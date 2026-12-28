import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
// import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { Types } from "mongoose";
import { signinSchema } from "@/schemas/signinSchema";
import {
  checkRateLimit,
  parseClientIp,
  TOO_MANY_ATTEMPTS,
} from "@/lib/rateLimit";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: "credentials",
      name: "Credentials",
      credentials: {
        identifier: { label: "Identifier", type: "string" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        // The body can be JSON, so these may not be strings.
        const parsed = signinSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }
        const { identifier, password } = parsed.data;

        try {
          await dbConnect();

          // Counted per sender, so nobody can lock an owner out of their account.
          const ip = parseClientIp(req.headers?.["x-forwarded-for"]);
          const retryAfter =
            (await checkRateLimit("loginPerIp", ip)) ??
            (await checkRateLimit("loginPerIpAndAccount", `${ip}|${identifier}`));
          if (retryAfter !== null) {
            throw new Error(TOO_MANY_ATTEMPTS);
          }

          const user = await UserModel.findOne({
            $or: [
              { email: identifier },
              { username: identifier },
            ],
          });
          if (!user) {
            throw new Error("User not found");
          }

          if (!user.isVerified) {
            throw new Error("User is not verified");
          }

          const isValidPassword = await bcrypt.compare(
            password,
            user.password,
          );
          if (isValidPassword) {
            const userId =
              user._id instanceof Types.ObjectId
                ? user._id.toString()
                : String(user._id);
            return {
              id: userId,
              email: user.email,
              username: user.username,
              isVerified: user.isVerified,
              isAcceptingMessages: user.isAcceptingMessages,
            };
          } else {
            throw new Error("Invalid password");
          }
        } catch (err) {
          if (err instanceof Error) {
            // NextAuth shows thrown messages on the sign-in page, so only this
            // one may leave; database errors could reveal server details.
            if (err.message === TOO_MANY_ATTEMPTS) {
              throw err;
            }
            console.log(err.message);
          }
          return null;
        }
      },
    }),
    // GoogleProvider
    // GoogleProvider({
    //   clientId: process.env.GOOGLE_CLIENT_ID!,
    //   clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    // }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token._id = user._id?.toString();
        token.isVerified = user.isVerified;
        token.username = user.username;
        token.isAcceptingMessages = user.isAcceptingMessages;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user._id = token._id;
        session.user.isVerified = token.isVerified;
        session.user.username = token.username;
        session.user.isAcceptingMessages = token.isAcceptingMessages;
      }
      return session;
    },
  },
  pages: {
    signIn: "/signin",
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

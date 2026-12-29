import { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
// import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { Types } from "mongoose";
import { NOT_VERIFIED, signinSchema } from "@/schemas/signinSchema";
import {
  checkRateLimit,
  parseClientIp,
  TOO_MANY_ATTEMPTS,
} from "@/lib/rateLimit";

/** True if the account is gone or its password was reset after this login. */
async function isLoginEnded(token: JWT): Promise<boolean> {
  try {
    await dbConnect();
    const user = await UserModel.findById(token.sub)
      .select("sessionVersion")
      .lean();
    return (
      !user || (user.sessionVersion ?? 0) !== (token.sessionVersion ?? 0)
    );
  } catch (err) {
    // Counting this as ended would delete the login cookie, so a short database
    // outage would log everyone out. Messages can't be read without it anyway.
    console.error(
      "Error checking login:",
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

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

          const isValidPassword = await bcrypt.compare(
            password,
            user.password,
          );
          if (isValidPassword) {
            // Checked after the password, so only the owner learns this.
            if (!user.isVerified) {
              throw new Error(NOT_VERIFIED + user.username);
            }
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
              sessionVersion: user.sessionVersion,
            };
          } else {
            throw new Error("Invalid password");
          }
        } catch (err) {
          if (err instanceof Error) {
            // NextAuth shows thrown messages on the sign-in page, so only these
            // may leave; database errors could reveal server details.
            if (
              err.message === TOO_MANY_ATTEMPTS ||
              err.message.startsWith(NOT_VERIFIED)
            ) {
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
        token.sessionVersion = user.sessionVersion;
      } else if (await isLoginEnded(token)) {
        // NextAuth answers a throw by removing the login cookie.
        throw new Error("Login is no longer valid");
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

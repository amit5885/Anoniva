const tasks: Promise<void>[] = [];

/** Stands in for Next's `after`, which works only inside a running server. */
export const after = (task: () => Promise<void>) => void tasks.push(task());

/** Waits for the work that routes do after their response. */
export const afterResponse = () => Promise.all(tasks.splice(0));

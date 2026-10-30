import { env as nodeEnv } from "node:process";

export const env = Object.keys(process.env).length > 0 ? process.env : nodeEnv;

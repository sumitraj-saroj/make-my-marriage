import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose.ts";
import { Membership } from "../src/models/Membership.ts";
import { PasswordReset } from "../src/models/PasswordReset.ts";
import { RateLimit } from "../src/models/RateLimit.ts";
import { Session } from "../src/models/Session.ts";
import { User } from "../src/models/User.ts";
import { Wedding } from "../src/models/Wedding.ts";

async function main() {
  await connectToDatabase();

  const models = [User, Session, PasswordReset, Wedding, Membership, RateLimit];
  for (const model of models) {
    await model.syncIndexes();
    console.log(`Synced indexes for ${model.modelName}`);
  }

  await mongoose.disconnect();
  console.log("All Mongoose indexes synchronized.");
}

main().catch(async (error) => {
  console.error("Failed to sync indexes:", error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

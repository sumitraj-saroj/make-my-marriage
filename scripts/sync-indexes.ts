import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db/mongoose.ts";
import { EmailJob } from "../src/models/EmailJob.ts";
import { Event } from "../src/models/Event.ts";
import { Expense } from "../src/models/Expense.ts";
import { Guest } from "../src/models/Guest.ts";
import { MemberInvite } from "../src/models/MemberInvite.ts";
import { Membership } from "../src/models/Membership.ts";
import { PasswordReset } from "../src/models/PasswordReset.ts";
import { Photo } from "../src/models/Photo.ts";
import { RateLimit } from "../src/models/RateLimit.ts";
import { Session } from "../src/models/Session.ts";
import { Task } from "../src/models/Task.ts";
import { User } from "../src/models/User.ts";
import { Vendor } from "../src/models/Vendor.ts";
import { Wedding } from "../src/models/Wedding.ts";

async function main() {
  await connectToDatabase();

  const models = [
    User,
    Session,
    PasswordReset,
    Wedding,
    Membership,
    MemberInvite,
    Event,
    EmailJob,
    Task,
    Guest,
    Expense,
    Vendor,
    Photo,
    RateLimit,
  ];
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

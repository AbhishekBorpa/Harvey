import { pgTable, uuid, text, timestamp, integer } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { plan } from "./owner";

export const workspaceSubscription = pgTable("workspace_subscription", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull().unique(),
  planId: uuid("plan_id").references(() => plan.id),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  status: text("status").notNull().default("trialing"), // trialing | active | past_due | cancelled
  seatLimit: integer("seat_limit").notNull().default(10),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

import bcrypt from "bcryptjs";
import { subDays } from "date-fns";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const database = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--if-empty")) {
    throw new Error("Usage: seed-demo.ts [--if-empty]");
  }
  const passwordHash = await bcrypt.hash("password123", 10);

  await database.$transaction(async (tx) => {
    if (args[0] === "--if-empty") {
      await tx.$executeRaw`LOCK TABLE "Organization", "User" IN SHARE ROW EXCLUSIVE MODE`;
      if (await tx.organization.findFirst() || await tx.user.findFirst()) {
        console.log("Skipping demo seed because organizations or users already exist.");
        return;
      }
    } else {
      await resetDemo(tx);
    }
    await createDemo(tx, passwordHash);
  }, { timeout: 60_000 });
}

async function resetDemo(prisma: Prisma.TransactionClient) {
  await prisma.auditLog.deleteMany();
  await prisma.invoiceLine.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.timeEntry.deleteMany();
  await prisma.expenseEntry.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.allocation.deleteMany();
  await prisma.resourceProfile.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.client.deleteMany();
  await prisma.organizationMember.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
}

async function createDemo(prisma: Prisma.TransactionClient, passwordHash: string) {
  const org = await prisma.organization.create({
    data: { name: "Demo Consulting Firm", slug: "demo-firm" },
  });

  await prisma.expenseCategory.createMany({
    data: [
      { organizationId: org.id, name: "Travel", code: "TRAVEL" },
      { organizationId: org.id, name: "Meals & Entertainment", code: "MEALS" },
      { organizationId: org.id, name: "Software & Subscriptions", code: "SOFTWARE" },
      { organizationId: org.id, name: "Office Supplies", code: "SUPPLIES" },
      { organizationId: org.id, name: "Other", code: "OTHER" },
    ],
  });
  const expenseCategories = await prisma.expenseCategory.findMany({
    where: { organizationId: org.id },
  });
  const categoryByCode = new Map(
    expenseCategories.map((category) => [category.code ?? category.name, category.id]),
  );

  const users = await Promise.all(
    [
      { email: "admin@demo.com", name: "Alex Admin", role: "ADMIN" as const },
      { email: "manager@demo.com", name: "Morgan Manager", role: "MANAGER" as const },
      { email: "consultant1@demo.com", name: "Casey Consultant", role: "CONSULTANT" as const },
      { email: "consultant2@demo.com", name: "Jordan Analyst", role: "CONSULTANT" as const },
      { email: "consultant3@demo.com", name: "Riley Developer", role: "CONSULTANT" as const },
      { email: "consultant4@demo.com", name: "Taylor Designer", role: "CONSULTANT" as const },
      { email: "consultant5@demo.com", name: "Sam Strategist", role: "CONSULTANT" as const },
      { email: "consultant6@demo.com", name: "Quinn Engineer", role: "CONSULTANT" as const },
    ].map(async (u) => {
      const user = await prisma.user.create({
        data: { email: u.email, name: u.name, passwordHash },
      });
      await prisma.organizationMember.create({
        data: { organizationId: org.id, userId: user.id, role: u.role },
      });
      return user;
    }),
  );

  const consultants = users.slice(2);

  for (const c of consultants) {
    await prisma.resourceProfile.create({
      data: {
        organizationId: org.id,
        userId: c.id,
        weeklyCapacityHrs: 40,
        costRate: 60 + Math.random() * 30,
        billRate: 140 + Math.random() * 40,
        skills: ["Consulting", "Delivery"],
      },
    });
  }

  const clients = await Promise.all(
    ["Acme Corp", "Globex Industries", "Initech LLC"].map((name) =>
      prisma.client.create({ data: { organizationId: org.id, name, email: `${name.split(" ")[0].toLowerCase()}@example.com` } }),
    ),
  );

  const projectData = [
    { name: "Digital Transformation", client: clients[0], budget: 400, billRateOverride: 150, billingModel: "TIME_AND_MATERIALS" as const },
    { name: "ERP Integration", client: clients[0], budget: 200, billingModel: "FIXED_FEE" as const, contractAmount: 48000 },
    { name: "Cloud Migration", client: clients[1], budget: 320, billingModel: "TIME_AND_MATERIALS" as const },
    { name: "Security Audit", client: clients[1], budget: 160, billingModel: "RETAINER" as const, contractAmount: 12000 },
    { name: "Process Optimization", client: clients[2], budget: 240, billingModel: "TIME_AND_MATERIALS" as const },
    { name: "Mobile App Build", client: clients[2], budget: 280, billingModel: "MILESTONE" as const, contractAmount: 75000 },
  ];

  const projects = await Promise.all(
    projectData.map((p) =>
      prisma.project.create({
        data: {
          organizationId: org.id,
          clientId: p.client.id,
          name: p.name,
          status: "ACTIVE",
          billingModel: p.billingModel,
          budgetHours: p.budget,
          contractAmount: "contractAmount" in p ? p.contractAmount : undefined,
          billRateOverride: "billRateOverride" in p ? p.billRateOverride : undefined,
          startDate: subDays(new Date(), 30),
        },
      }),
    ),
  );

  for (const project of projects) {
    for (const c of consultants.slice(0, 3)) {
      await prisma.projectMember.create({
        data: { organizationId: org.id, projectId: project.id, userId: c.id },
      });
    }
    await prisma.task.createMany({
      data: [
        { organizationId: org.id, projectId: project.id, name: "Discovery" },
        { organizationId: org.id, projectId: project.id, name: "Implementation" },
        { organizationId: org.id, projectId: project.id, name: "Testing" },
      ],
    });
  }

  const milestoneProject = projects.find((project) => project.name === "Mobile App Build");
  if (milestoneProject) {
    await prisma.milestone.createMany({
      data: [
        {
          organizationId: org.id,
          projectId: milestoneProject.id,
          name: "Discovery & Design",
          amount: 15000,
          status: "INVOICED",
          sortOrder: 0,
        },
        {
          organizationId: org.id,
          projectId: milestoneProject.id,
          name: "MVP Build",
          amount: 35000,
          status: "READY",
          sortOrder: 1,
        },
        {
          organizationId: org.id,
          projectId: milestoneProject.id,
          name: "Launch & Handoff",
          amount: 25000,
          status: "PLANNED",
          sortOrder: 2,
        },
      ],
    });
  }

  const tasks = await prisma.task.findMany({ where: { organizationId: org.id } });

  for (let d = 0; d < 14; d++) {
    const entryDate = subDays(new Date(), d);
    for (const c of consultants.slice(0, 4)) {
      const project = projects[d % projects.length];
      const task = tasks.find((t) => t.projectId === project.id);
      const status = d > 3 ? "APPROVED" : d > 1 ? "SUBMITTED" : "DRAFT";
      await prisma.timeEntry.create({
        data: {
          organizationId: org.id,
          projectId: project.id,
          taskId: task?.id,
          userId: c.id,
          entryDate,
          hours: 4 + (d % 3),
          billable: true,
          status,
          billingStatus: "UNBILLED",
          approvedById: status === "APPROVED" ? users[1].id : undefined,
          approvedAt: status === "APPROVED" ? new Date() : undefined,
        },
      });
    }
  }

  await prisma.allocation.createMany({
    data: consultants.slice(0, 3).flatMap((c, i) =>
      projects.slice(0, 2).map((p) => ({
        organizationId: org.id,
        projectId: p.id,
        userId: c.id,
        plannedHours: 80 + i * 10,
        startDate: subDays(new Date(), 7),
        endDate: subDays(new Date(), -21),
      })),
    ),
  });

  await prisma.expenseEntry.createMany({
    data: [
      {
        organizationId: org.id,
        projectId: projects[0].id,
        userId: consultants[0].id,
        categoryId: categoryByCode.get("TRAVEL"),
        expenseDate: subDays(new Date(), 6),
        amount: 85.42,
        description: "Client workshop rideshare",
        billable: true,
        status: "APPROVED",
        billingStatus: "UNBILLED",
      },
      {
        organizationId: org.id,
        projectId: projects[0].id,
        userId: consultants[1].id,
        categoryId: categoryByCode.get("MEALS"),
        expenseDate: subDays(new Date(), 4),
        amount: 42.18,
        description: "Team lunch during onsite discovery",
        billable: true,
        status: "SUBMITTED",
      },
      {
        organizationId: org.id,
        projectId: projects[2].id,
        userId: consultants[2].id,
        categoryId: categoryByCode.get("SOFTWARE"),
        expenseDate: subDays(new Date(), 3),
        amount: 129.99,
        description: "Cloud migration test account",
        billable: false,
        status: "DRAFT",
      },
    ],
  });

  const draftProject = projects[0];
  const rate = draftProject.billRateOverride;
  if (!rate) throw new Error("The example draft requires an agreed project rate");
  const approvedEntries = await prisma.timeEntry.findMany({
    where: {
      organizationId: org.id,
      projectId: draftProject.id,
      status: "APPROVED",
      billable: true,
      billingStatus: "UNBILLED",
      invoiceLine: { is: null },
    },
    orderBy: [{ entryDate: "asc" }, { user: { email: "asc" } }],
    take: 5,
    include: { user: true, task: true },
  });

  if (approvedEntries.length > 0) {
    const lines = approvedEntries.map((e) => {
      const amount = e.hours.mul(rate);
      return {
        organizationId: org.id,
        timeEntryId: e.id,
        description: `${e.user.name} — ${e.task?.name ?? "Work"}`,
        quantity: e.hours,
        unitRate: rate,
        amount,
      };
    });

    const invoice = await prisma.invoice.create({
      data: {
        organizationId: org.id,
        projectId: draftProject.id,
        clientId: draftProject.clientId,
        invoiceNumber: "INV-00001",
        status: "DRAFT",
        issueDate: new Date(),
        dueDate: subDays(new Date(), -30),
        subtotal: lines.map((line) => line.amount).reduce((sum, amount) => sum.add(amount)),
        lines: { create: lines },
      },
    });

    // The invoice lines reserve the work. Hours stay unbilled until issue.
    console.log(`Created draft invoice ${invoice.invoiceNumber}`);
  }

  const erpProject = projects.find((project) => project.name === "ERP Integration");
  if (erpProject) {
    await prisma.invoice.create({
      data: {
        organizationId: org.id,
        projectId: erpProject.id,
        clientId: erpProject.clientId,
        invoiceNumber: "INV-00002",
        status: "SENT",
        issueDate: subDays(new Date(), 10),
        dueDate: subDays(new Date(), -20),
        subtotal: 24000,
        lines: {
          create: [
            {
              organizationId: org.id,
              description: "Fixed fee — ERP Integration (50% complete)",
              quantity: 1,
              unitRate: 24000,
              amount: 24000,
            },
          ],
        },
      },
    });
    console.log("Created fixed-fee progress invoice INV-00002 for ERP Integration");
  }

  if (milestoneProject) {
    const discoveryMilestone = await prisma.milestone.findFirst({
      where: { organizationId: org.id, projectId: milestoneProject.id, name: "Discovery & Design" },
    });
    if (discoveryMilestone) {
      await prisma.invoice.create({
        data: {
          organizationId: org.id,
          projectId: milestoneProject.id,
          clientId: milestoneProject.clientId,
          invoiceNumber: "INV-00003",
          status: "SENT",
          issueDate: subDays(new Date(), 7),
          dueDate: subDays(new Date(), -23),
          subtotal: 15000,
          lines: {
            create: [
              {
                organizationId: org.id,
                milestoneId: discoveryMilestone.id,
                description: `Milestone — Discovery & Design (${milestoneProject.name})`,
                quantity: 1,
                unitRate: 15000,
                amount: 15000,
              },
            ],
          },
        },
      });
      console.log("Created milestone invoice INV-00003 for Discovery & Design");
    }
  }

  await prisma.organization.update({
    where: { id: org.id },
    data: { nextInvoiceNumber: 3 },
  });

  console.log("Demo seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => database.$disconnect());

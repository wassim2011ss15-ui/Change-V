import { PrismaClient, Platform, OfferStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== "development" || process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Refusing to seed: this demo seed is development-only. Set NODE_ENV=development and ALLOW_DEMO_SEED=true explicitly.",
    );
  }

  const demoUsers = [
    {
      authProvider: "demo",
      authSubject: "change-v-demo-user-001",
      profile: { create: { displayName: "Demo Explorer", locale: "en" } },
    },
    {
      authProvider: "demo",
      authSubject: "change-v-demo-user-002",
      profile: { create: { displayName: "مستخدم تجريبي", locale: "ar" } },
    },
  ];

  const users = await Promise.all(
    demoUsers.map((user) =>
      prisma.user.upsert({
        where: {
          authProvider_authSubject: {
            authProvider: user.authProvider,
            authSubject: user.authSubject,
          },
        },
        update: {},
        create: user,
      }),
    ),
  );

  await prisma.offer.upsert({
    where: { id: "00000000-0000-4000-8000-000000000101" },
    update: {},
    create: {
      id: "00000000-0000-4000-8000-000000000101",
      ownerId: users[0].id,
      platform: Platform.EFOOTBALL,
      desiredPlatform: Platform.FREE_FIRE,
      title: "Demo listing — discussion only",
      description:
        "Synthetic development sample. No account credentials, access codes, or proof of ownership. Do not use this listing to transfer accounts.",
      status: OfferStatus.PUBLISHED,
    },
  });

  console.info("Inserted development-only CHANGE V sample data.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

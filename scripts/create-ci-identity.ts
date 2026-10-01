import { prisma } from "../src/lib/prisma";

if (process.env.CI !== "true") throw new Error("CI_IDENTITY_CREATION_REQUIRES_CI");
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!/^sqlserver:\/\/(127\.0\.0\.1|localhost)(:1433)?;/i.test(databaseUrl)) {
  throw new Error("CI_IDENTITY_DATABASE_MUST_BE_LOCAL_SQL_SERVER");
}

const userId = "ci-user-0001";
const email = "ci-user@reward-router.invalid";

await prisma.$transaction(async (tx) => {
  const existingUsers = await tx.appUser.count();
  if (existingUsers !== 0) throw new Error("CI_DATABASE_MUST_START_EMPTY");
  await tx.appUser.create({
    data: {
      id: userId,
      email,
      roles: {
        create: [{ role: "authenticated" }, { role: "admin" }],
      },
    },
  });
});

const user = await prisma.appUser.findUnique({
  where: { id: userId },
  include: { roles: { orderBy: { role: "asc" } } },
});
if (!user || user.email !== email) throw new Error("CI_IDENTITY_NOT_CREATED");
const roles = user.roles.map((entry) => entry.role);
if (!roles.includes("authenticated") || !roles.includes("admin") || roles.length !== 2) {
  throw new Error("CI_IDENTITY_ROLES_INVALID");
}
if ((await prisma.appUser.count()) !== 1) throw new Error("CI_MUST_HAVE_EXACTLY_ONE_IDENTITY");

const encode = (selectedRoles: string[]) =>
  Buffer.from(JSON.stringify({ userId, userDetails: email, userRoles: selectedRoles }), "utf8").toString("base64");

process.stdout.write(`CI_USER_PRINCIPAL=${encode(["authenticated"])}\n`);
process.stdout.write(`CI_ADMIN_PRINCIPAL=${encode(["authenticated", "admin"])}\n`);
await prisma.$disconnect();

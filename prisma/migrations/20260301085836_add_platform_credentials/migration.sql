-- CreateTable
CREATE TABLE "PlatformCredential" (
    "id" SERIAL NOT NULL,
    "clerkId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "emailEnc" TEXT NOT NULL,
    "passwordEnc" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformCredential_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformCredential_clerkId_platform_key" ON "PlatformCredential"("clerkId", "platform");

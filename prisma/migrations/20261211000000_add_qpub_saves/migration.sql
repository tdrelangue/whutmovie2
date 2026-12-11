-- CreateTable
CREATE TABLE "public"."QpubSave" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QpubSave_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QpubSave_userId_idx" ON "public"."QpubSave"("userId");

-- AddForeignKey
ALTER TABLE "public"."QpubSave" ADD CONSTRAINT "QpubSave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;


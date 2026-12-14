-- CreateTable
CREATE TABLE "CarSpinFrame" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "carId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "urlSmall" TEXT NOT NULL,
    CONSTRAINT "CarSpinFrame_carId_fkey" FOREIGN KEY ("carId") REFERENCES "Car" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Car" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "kmDriven" INTEGER NOT NULL,
    "fuelType" TEXT NOT NULL,
    "transmission" TEXT NOT NULL,
    "boardType" TEXT NOT NULL DEFAULT 'T_BOARD',
    "owners" TEXT NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "fcValidTill" DATETIME,
    "permitValidTill" DATETIME,
    "insuranceValidTill" DATETIME,
    "insuranceType" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "soldAt" DATETIME,
    "spinFrameCount" INTEGER NOT NULL DEFAULT 0,
    "modelGlbUrl" TEXT,
    "spinVideoUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Car" ("boardType", "brand", "createdAt", "description", "fcValidTill", "featured", "fuelType", "id", "insuranceType", "insuranceValidTill", "kmDriven", "model", "owners", "permitValidTill", "price", "registrationNumber", "soldAt", "status", "title", "transmission", "updatedAt", "year") SELECT "boardType", "brand", "createdAt", "description", "fcValidTill", "featured", "fuelType", "id", "insuranceType", "insuranceValidTill", "kmDriven", "model", "owners", "permitValidTill", "price", "registrationNumber", "soldAt", "status", "title", "transmission", "updatedAt", "year" FROM "Car";
DROP TABLE "Car";
ALTER TABLE "new_Car" RENAME TO "Car";
CREATE INDEX "Car_status_featured_idx" ON "Car"("status", "featured");
CREATE INDEX "Car_brand_idx" ON "Car"("brand");
CREATE INDEX "Car_boardType_idx" ON "Car"("boardType");
CREATE INDEX "Car_price_idx" ON "Car"("price");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "CarSpinFrame_carId_index_idx" ON "CarSpinFrame"("carId", "index");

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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Car" ("boardType", "brand", "createdAt", "description", "fcValidTill", "featured", "fuelType", "id", "insuranceType", "insuranceValidTill", "kmDriven", "model", "owners", "permitValidTill", "price", "registrationNumber", "soldAt", "status", "title", "transmission", "updatedAt", "year") SELECT 'T_BOARD', "brand", "createdAt", "description", "fcValidTill", "featured", "fuelType", "id", "insuranceType", "insuranceValidTill", "kmDriven", "model", "owners", "permitValidTill", "price", "registrationNumber", "soldAt", "status", "title", "transmission", "updatedAt", "year" FROM "Car";
DROP TABLE "Car";
ALTER TABLE "new_Car" RENAME TO "Car";
CREATE INDEX "Car_status_featured_idx" ON "Car"("status", "featured");
CREATE INDEX "Car_brand_idx" ON "Car"("brand");
CREATE INDEX "Car_boardType_idx" ON "Car"("boardType");
CREATE INDEX "Car_price_idx" ON "Car"("price");
CREATE TABLE "new_SellRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "enquiryId" TEXT NOT NULL,
    "brandModel" TEXT NOT NULL,
    "registrationYear" INTEGER NOT NULL,
    "boardType" TEXT NOT NULL DEFAULT 'T_BOARD',
    "fuelType" TEXT NOT NULL,
    "kmDriven" INTEGER NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "localityAndExpectedPrice" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SellRequest_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "Enquiry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SellRequest" ("boardType", "brandModel", "createdAt", "enquiryId", "fuelType", "id", "kmDriven", "localityAndExpectedPrice", "mobile", "ownerName", "registrationNumber", "registrationYear") SELECT 'T_BOARD', "brandModel", "createdAt", "enquiryId", "fuelType", "id", "kmDriven", "localityAndExpectedPrice", "mobile", "ownerName", "registrationNumber", "registrationYear" FROM "SellRequest";
DROP TABLE "SellRequest";
ALTER TABLE "new_SellRequest" RENAME TO "SellRequest";
CREATE UNIQUE INDEX "SellRequest_enquiryId_key" ON "SellRequest"("enquiryId");
CREATE TABLE "new_ShowroomSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "dealershipName" TEXT NOT NULL,
    "contactPerson" TEXT NOT NULL DEFAULT 'Balaji N',
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "whatsappNumber" TEXT NOT NULL,
    "openingHours" TEXT NOT NULL,
    "mapUrl" TEXT NOT NULL DEFAULT 'https://maps.app.goo.gl/wtjFFQJAoXJ7vwGF6',
    "newEnquiryAlerts" BOOLEAN NOT NULL DEFAULT true,
    "autoHideSoldDays" INTEGER,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_ShowroomSettings" ("address", "autoHideSoldDays", "dealershipName", "id", "newEnquiryAlerts", "openingHours", "phone", "updatedAt", "whatsappNumber") SELECT "address", "autoHideSoldDays", "dealershipName", "id", "newEnquiryAlerts", "openingHours", "phone", "updatedAt", "whatsappNumber" FROM "ShowroomSettings";
DROP TABLE "ShowroomSettings";
ALTER TABLE "new_ShowroomSettings" RENAME TO "ShowroomSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

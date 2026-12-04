-- Add business tables without altering Better Auth tables.
CREATE TYPE "OrderStatus" AS ENUM (
    'PENDING',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'REFUNDED'
);

CREATE TYPE "DatasetStatus" AS ENUM (
    'READY',
    'PROCESSING',
    'FAILED'
);

CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL DEFAULT 'Uncategorized',
    "price" DECIMAL(12,2) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "company" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "total" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "orderedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Dataset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "status" "DatasetStatus" NOT NULL DEFAULT 'READY',
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Dataset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Product_ownerId_id_key" ON "Product"("ownerId", "id");
CREATE UNIQUE INDEX "Product_ownerId_sku_key" ON "Product"("ownerId", "sku");
CREATE INDEX "Product_ownerId_category_idx" ON "Product"("ownerId", "category");
CREATE INDEX "Product_ownerId_createdAt_idx" ON "Product"("ownerId", "createdAt");

CREATE UNIQUE INDEX "Customer_ownerId_id_key" ON "Customer"("ownerId", "id");
CREATE UNIQUE INDEX "Customer_ownerId_email_key" ON "Customer"("ownerId", "email");
CREATE INDEX "Customer_ownerId_name_idx" ON "Customer"("ownerId", "name");
CREATE INDEX "Customer_ownerId_createdAt_idx" ON "Customer"("ownerId", "createdAt");

CREATE UNIQUE INDEX "Order_ownerId_id_key" ON "Order"("ownerId", "id");
CREATE UNIQUE INDEX "Order_ownerId_orderNumber_key" ON "Order"("ownerId", "orderNumber");
CREATE INDEX "Order_ownerId_orderedAt_idx" ON "Order"("ownerId", "orderedAt");
CREATE INDEX "Order_ownerId_status_orderedAt_idx" ON "Order"("ownerId", "status", "orderedAt");
CREATE INDEX "Order_ownerId_customerId_idx" ON "Order"("ownerId", "customerId");

CREATE UNIQUE INDEX "OrderItem_ownerId_id_key" ON "OrderItem"("ownerId", "id");
CREATE INDEX "OrderItem_ownerId_productId_idx" ON "OrderItem"("ownerId", "productId");
CREATE INDEX "OrderItem_ownerId_orderId_idx" ON "OrderItem"("ownerId", "orderId");

CREATE INDEX "Dataset_ownerId_createdAt_idx" ON "Dataset"("ownerId", "createdAt");
CREATE INDEX "Dataset_ownerId_status_idx" ON "Dataset"("ownerId", "status");

ALTER TABLE "Product"
    ADD CONSTRAINT "Product_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Customer"
    ADD CONSTRAINT "Customer_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Order"
    ADD CONSTRAINT "Order_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Order"
    ADD CONSTRAINT "Order_ownerId_customerId_fkey"
    FOREIGN KEY ("ownerId", "customerId") REFERENCES "Customer"("ownerId", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "OrderItem"
    ADD CONSTRAINT "OrderItem_ownerId_orderId_fkey"
    FOREIGN KEY ("ownerId", "orderId") REFERENCES "Order"("ownerId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem"
    ADD CONSTRAINT "OrderItem_ownerId_productId_fkey"
    FOREIGN KEY ("ownerId", "productId") REFERENCES "Product"("ownerId", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Dataset"
    ADD CONSTRAINT "Dataset_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

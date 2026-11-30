-- Idempotency key for messages queued on the client.
ALTER TABLE "Message" ADD COLUMN "clientId" TEXT;

CREATE UNIQUE INDEX "Message_clientId_key" ON "Message"("clientId");

CREATE TABLE "RoomPhoto" (
  "roomId" INTEGER PRIMARY KEY,
  "content" BYTEA NOT NULL,
  "version" TEXT NOT NULL,
  CONSTRAINT "RoomPhoto_roomId_fkey" FOREIGN KEY ("roomId")
    REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

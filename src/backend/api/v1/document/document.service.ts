import { PrismaClient } from "@prisma/client";

export interface CreateDocumentData {
  userId: string;
}

class DocumentService {
  constructor(private db: PrismaClient) {}

  public async createDocument(data: CreateDocumentData) {
    return await this.db.document.create({
      data: {
        userId: data.userId,
      },
    });
  }

  public async getDocuments(userId: string) {
    return await this.db.document.findMany({
      where: { userId },
      orderBy: { id: "desc" },
      select: {
        id: true,
        userId: true,
      },
    });
  }

  public async getDocument(documentId: string, userId: string) {
    return await this.db.document.findFirst({
      where: {
        id: documentId,
        userId,
      },
    });
  }

  public async deleteDocument(documentId: string, userId: string) {
    return await this.db.document.deleteMany({
      where: {
        id: documentId,
        userId,
      },
    });
  }
}

export default DocumentService;

import { PrismaClient } from "@prisma/client";
import { InputJsonValue } from "@prisma/client/runtime/library";
import { Paragraph } from "@shared/tools/schema";
import { generateId, UIMessage, UIMessagePart, validateUIMessages } from "ai";
import {
  generateConversationTitle,
  extractTextFromMessage,
} from "../../../lib/title-generator";

export interface CreateConversationData {
  userId: string;
  title?: string;
  documentId?: string;
}

class AssistantService {
  constructor(private db: PrismaClient) {}

  public async createConversation(data: CreateConversationData) {
    return await this.db.conversation.create({
      data: {
        userId: data.userId,
        title: data.title,
        documentId: data.documentId,
      },
    });
  }

  public async getConversations(
    userId: string,
    page: number = 1,
    limit: number = 10,
    documentId?: string,
    search?: string,
  ) {
    const skip = (page - 1) * limit;

    const whereClause: any = { userId };
    if (documentId) {
      whereClause.documentId = documentId;
    }
    if (search) {
      whereClause.title = {
        contains: search,
        mode: "insensitive",
      };
    }

    const totalCount = await this.db.conversation.count({
      where: whereClause,
    });

    const conversations = await this.db.conversation.findMany({
      where: whereClause,
      select: {
        id: true,
        title: true,
        documentId: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: limit,
    });

    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    return {
      conversations,
      pageInfo: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNextPage,
        hasPreviousPage,
      },
    };
  }

  public async getConversation(conversationId: string, userId: string) {
    return await this.db.conversation.findFirst({
      where: {
        id: conversationId,
        userId,
      },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  }

  public async getConversationMessages(
    conversationId: string,
    userId: string,
  ): Promise<UIMessage[]> {
    const conversation = await this.db.conversation.findFirst({
      where: {
        id: conversationId,
        userId,
      },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Convert stored messages to UIMessage format
    return conversation.messages.map(
      (message): Pick<UIMessage, "id" | "role" | "parts" | "metadata"> => ({
        id: message.id,
        role: message.role,
        parts: message.parts as UIMessage["parts"],
        metadata: message.metadata,
      }),
    );
  }

  public async saveMessages(
    conversationId: string,
    userId: string,
    messages: UIMessage[],
  ) {
    // First verify the conversation belongs to the user
    const conversation = await this.db.conversation.findFirst({
      where: {
        id: conversationId,
        userId,
      },
    });

    if (!conversation) {
      console.error(
        `[DEBUG] Conversation ${conversationId} not found for user ${userId}`,
      );
      throw new Error("Conversation not found");
    }

    // Check if this is the first user message and generate title if needed
    // We determine this by checking if there's only one user message in the conversation
    const userMessages = messages.filter((msg) => msg.role === "user");
    const isFirstUserMessage = userMessages.length === 1;

    if (isFirstUserMessage) {
      const firstUserMessage = userMessages[0];
      const messageText = extractTextFromMessage(firstUserMessage);
      if (messageText.trim()) {
        const generatedTitle = generateConversationTitle(messageText);
        await this.updateConversationTitle(
          conversationId,
          userId,
          generatedTitle,
        );
      }
    }

    // Normalize message IDs to ensure they are non-empty and stable
    const normalizedMessages = messages.map((message) => ({
      ...message,
      id: message.id && String(message.id).trim() ? message.id : generateId(),
    }));

    // Delete all messages and re-insert them
    // This is a workaround as the id coming from the client may not be stable
    /**
     * @todo Optimize this to do upsert instead of delete + create. The problem could be on the client side where message IDs are not stable across edits/saves, leading to unnecessary insertions.
     *
     */
    await this.db.message.deleteMany({
      where: { chatId: conversationId },
    });
    for (const message of normalizedMessages) {
      await this.db.message.create({
        data: {
          id: message.id,
          role: message.role,
          parts: message.parts as InputJsonValue[],
          metadata: message.metadata as InputJsonValue[],
          chatId: conversationId,
        },
      });
    }
    return normalizedMessages;
  }

  public async validateAndLoadMessages(
    allMessages?: UIMessage[],
  ): Promise<UIMessage[]> {
    // Validate messages (this ensures they match current schemas)
    try {
      return await validateUIMessages({
        messages: allMessages,
      });
    } catch (error) {
      console.error("Message validation failed:", error);
      // If validation fails, return only the new message or empty array
      return allMessages ? allMessages : [];
    }
  }

  public async updateConversationTitle(
    conversationId: string,
    userId: string,
    title: string,
  ) {
    return await this.db.conversation.updateMany({
      where: {
        id: conversationId,
        userId,
      },
      data: {
        title,
      },
    });
  }

  public async deleteConversation(conversationId: string, userId: string) {
    // Delete all messages first
    await this.db.message.deleteMany({
      where: { chatId: conversationId },
    });

    // Then delete the conversation
    return await this.db.conversation.deleteMany({
      where: {
        id: conversationId,
        userId,
      },
    });
  }

  public async convertParagraphsToXML(_paragraphs: Paragraph[]) {}
}

export default AssistantService;

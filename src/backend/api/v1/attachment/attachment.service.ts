import {
  BlobServiceClient,
  StorageSharedKeyCredential,
  generateBlobSASQueryParameters,
  BlobSASPermissions,
} from "@azure/storage-blob";
import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import mammoth from "mammoth";
import Redis from "ioredis";
import pdf from "pdf-parse";
import { env } from "@/backend/lib/env";

export interface AttachmentResponse {
  _id: string;
  signedUrl: string;
  fileKey: string;
  expiresIn: number;
}

export class AttachmentService {
  private blobServiceClient?: BlobServiceClient;
  private containerName?: string;
  private accountName?: string;
  private accountKey?: string;

  constructor(
    private db: PrismaClient,
    private redis?: Redis,
    accountName?: string,
    accountKey?: string,
    containerName?: string,
  ) {
    // Store credentials for SAS token generation
    if (accountName && accountKey) {
      this.accountName = accountName;
      this.accountKey = accountKey;

      const sharedKeyCredential = new StorageSharedKeyCredential(
        accountName,
        accountKey,
      );

      this.containerName = containerName || "";
      // Create blob service client
      const storageUrl = new URL(
        `https://${accountName}.blob.core.windows.net`,
      );

      this.blobServiceClient = new BlobServiceClient(
        storageUrl.toString(),
        sharedKeyCredential,
      );
    }
  }

  async generateSignedUrl(
    fileName: string,
    fileSize: number,
    userId: string,
    conversationId: string,
  ): Promise<AttachmentResponse> {
    try {
      // Auto-detect contentType and size
      const contentType = this.getContentTypeFromFileName(fileName);

      // Generate unique file key
      const fileExtension = this.getFileExtension(fileName);
      const fileKey = `${userId}/${uuidv4()}${fileExtension}`;

      // Create attachment record in database
      const attachment = await this.db.attachment.create({
        data: {
          fileName: fileName,
          contentType: contentType,
          size: fileSize,
          fileKey: fileKey,
          userId: userId,
          conversationId: conversationId,
          status: "pending",
        },
      });

      // Get container client
      const containerClient = this.blobServiceClient!.getContainerClient(
        this.containerName!,
      );

      // Get blob client
      const blobClient = containerClient.getBlobClient(fileKey);

      // Generate SAS token for upload
      const expiresOn = new Date();
      expiresOn.setHours(expiresOn.getHours() + 1); // 1 hour expiry

      // Create fresh credential for SAS token generation
      const sharedKeyCredential = new StorageSharedKeyCredential(
        this.accountName!,
        this.accountKey!,
      );

      const sasOptions = {
        containerName: this.containerName!,
        blobName: fileKey,
        permissions: BlobSASPermissions.parse("w"), // write permission
        startsOn: new Date(),
        expiresOn: expiresOn,
      };

      const sasToken = generateBlobSASQueryParameters(
        sasOptions,
        sharedKeyCredential,
      ).toString();

      const signedUrl = new URL(blobClient.url);
      signedUrl.search = sasToken;

      return {
        _id: attachment.id,
        signedUrl: signedUrl.toString(),
        fileKey: fileKey,
        expiresIn: 3600, // 1 hour in seconds
      };
    } catch (error) {
      console.error("Error generating signed URL:", error);
      throw new Error("Failed to generate signed URL for upload");
    }
  }

  async markAsUploaded(attachmentId: string, userId: string): Promise<any> {
    try {
      const attachment = await this.db.attachment.findFirst({
        where: {
          id: attachmentId,
          userId: userId,
        },
      });

      if (!attachment) {
        throw new Error("Attachment not found");
      }

      const updatedAttachment = await this.db.attachment.update({
        where: {
          id: attachmentId,
          userId: userId, // Ensure user can only update their own attachments
        },
        data: {
          status: "uploaded",
          uploadedAt: new Date(),
        },
      });

      // Convert MSG and EML files to PDF synchronously during upload flow
      if (this.needsConversion(attachment.fileName)) {
        try {
          await this.convertToPdfAsync(
            attachmentId,
            userId,
            attachment.fileKey,
          );

          // Fetch the updated attachment with conversion info
          const convertedAttachment = await this.db.attachment.findFirst({
            where: {
              id: attachmentId,
              userId: userId,
            },
          });

          if (convertedAttachment) {
            // Type assertion needed until TS server picks up new Prisma types
            const attachmentWithConversion = convertedAttachment as any;

            // If conversion completed, return PDF info instead of original
            if (
              attachmentWithConversion.conversionStatus === "completed" &&
              attachmentWithConversion.convertedPdfFileKey
            ) {
              return {
                ...convertedAttachment,
                // Override with PDF file info
                fileKey: attachmentWithConversion.convertedPdfFileKey,
                fileName: convertedAttachment.fileName.replace(
                  /\.(msg|eml)$/i,
                  ".pdf",
                ),
                contentType: "application/pdf",
                // Keep original info for reference
                originalFileKey: convertedAttachment.fileKey,
                originalFileName: convertedAttachment.fileName,
                originalContentType: convertedAttachment.contentType,
                // Add conversion info
                conversionStatus: attachmentWithConversion.conversionStatus,
                convertedAt: attachmentWithConversion.convertedAt,
              };
            }
          }
        } catch (conversionError) {
          console.error(
            `Error converting attachment ${attachmentId} to PDF:`,
            conversionError,
          );
          // If conversion fails, still return the original attachment
          // but log the error
        }
      }

      return updatedAttachment;
    } catch (error) {
      console.error("Error marking attachment as uploaded:", error);
      throw new Error("Failed to update attachment status");
    }
  }

  async softDelete(attachmentId: string, userId: string): Promise<any> {
    try {
      const deletedAttachment = await this.db.attachment.update({
        where: {
          id: attachmentId,
          userId: userId, // Ensure user can only delete their own attachments
        },
        data: {
          status: "deleted",
          deletedAt: new Date(),
        },
      });
      return deletedAttachment;
    } catch (error) {
      console.error("Error soft deleting attachment:", error);
      throw new Error("Failed to delete attachment");
    }
  }

  async softDeleteMultiple(
    attachmentIds: string[],
    userId: string,
  ): Promise<any[]> {
    try {
      await this.db.attachment.updateMany({
        where: {
          id: { in: attachmentIds },
          userId: userId, // Ensure user can only delete their own attachments
        },
        data: {
          status: "deleted",
          deletedAt: new Date(),
        },
      });

      // Return the updated attachments
      return await this.db.attachment.findMany({
        where: {
          id: { in: attachmentIds },
          userId: userId,
        },
      });
    } catch (error) {
      console.error("Error soft deleting multiple attachments:", error);
      throw new Error("Failed to delete attachments");
    }
  }

  async getAttachment(attachmentId: string, userId: string) {
    try {
      return await this.db.attachment.findFirst({
        where: {
          id: attachmentId,
          userId: userId,
          status: { not: "deleted" },
        },
      });
    } catch (error) {
      console.error("Error fetching attachment:", error);
      throw new Error("Failed to fetch attachment");
    }
  }

  async getUserAttachments(userId: string, conversationId: string) {
    try {
      const attachments = await this.db.attachment.findMany({
        where: {
          userId: userId,
          conversationId: conversationId,
          status: { not: "deleted" },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      // Transform attachments to show converted PDF instead of original MSG/EML when available
      return attachments.map((attachment) => {
        // Type assertion needed until TS server picks up new Prisma types
        const attachmentWithConversion = attachment as any;

        // If conversion is completed and we have a converted PDF, return PDF info
        if (
          attachmentWithConversion.conversionStatus === "completed" &&
          attachmentWithConversion.convertedPdfFileKey
        ) {
          return {
            ...attachment,
            // Override with PDF file info
            fileKey: attachmentWithConversion.convertedPdfFileKey,
            fileName: attachment.fileName.replace(/\.(msg|eml)$/i, ".pdf"),
            contentType: "application/pdf",
            // Keep original info for reference
            originalFileKey: attachment.fileKey,
            originalFileName: attachment.fileName,
            originalContentType: attachment.contentType,
            // Add conversion info
            conversionStatus: attachmentWithConversion.conversionStatus,
            convertedAt: attachmentWithConversion.convertedAt,
          };
        }

        // Otherwise return as-is (for PDF, DOCX, or files still converting)
        return attachment;
      });
    } catch (error) {
      console.error("Error fetching user attachments:", error);
      throw new Error("Failed to fetch attachments");
    }
  }

  async getSignedGetUrl(
    attachmentId: string,
    userId: string,
  ): Promise<{ signedUrl: string; expiresIn: number }> {
    if (!this.accountName || !this.accountKey) {
      throw new Error("Azure Storage credentials not configured");
    }

    // Check ownership and get attachment
    const attachment = await this.db.attachment.findFirst({
      where: {
        id: attachmentId,
        userId: userId,
        status: { not: "deleted" },
      },
    });

    if (!attachment) {
      throw new Error("Attachment not found or access denied");
    }

    // Get container client
    const containerClient = this.blobServiceClient!.getContainerClient(
      this.containerName!,
    );

    // Use converted PDF file key if available, otherwise use original file key
    let fileKey = (attachment as any).convertedPdfFileKey || attachment.fileKey;

    // If file is not a PDF, replace extension with .pdf
    if (!fileKey.toLowerCase().endsWith(".pdf")) {
      fileKey = fileKey.replace(/\.[^.]+$/, ".pdf");
    }

    // Get blob client - ensure blob name doesn't have leading/trailing slashes
    const blobName = fileKey.replace(/^\/+|\/+$/g, "");
    const blobClient = containerClient.getBlobClient(blobName);

    // Generate SAS token for GET (read permission) with 10 minute expiry
    const expiresOn = new Date();
    expiresOn.setMinutes(expiresOn.getMinutes() + 10); // 10 minutes expiry

    // Create fresh credential for SAS token generation
    const sharedKeyCredential = new StorageSharedKeyCredential(
      this.accountName,
      this.accountKey,
    );

    // Set startsOn to 1 minute ago to account for clock skew between servers
    const startsOn = new Date();
    startsOn.setMinutes(startsOn.getMinutes() - 3);

    const sasOptions = {
      containerName: this.containerName!,
      blobName: blobName,
      permissions: BlobSASPermissions.parse("r"), // read permission
      // startsOn: startsOn,
      expiresOn: expiresOn,
    };

    try {
      const sasToken = generateBlobSASQueryParameters(
        sasOptions,
        sharedKeyCredential,
      ).toString();

      // Construct the signed URL using the same pattern as generateSignedUrl
      const signedUrl = new URL(blobClient.url);
      signedUrl.search = sasToken;

      return {
        signedUrl: signedUrl.toString(),
        expiresIn: 600, // 10 minutes in seconds
      };
    } catch (error) {
      console.error("Error generating SAS token:", error);
      console.error("SAS Options:", {
        containerName: sasOptions.containerName,
        blobName: sasOptions.blobName,
        accountName: this.accountName,
      });
      throw new Error(
        `Failed to generate SAS token: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  async getFileInfoWithDownloadUrl(
    attachmentId: string,
    userId: string,
  ): Promise<{ downloadUrl: string; fileInfo: any }> {
    if (!this.accountName || !this.accountKey) {
      throw new Error("Azure Storage credentials not configured");
    }

    const attachment = await this.db.attachment.findFirst({
      where: {
        id: attachmentId,
        userId: userId,
        status: { not: "deleted" },
      },
    });

    if (!attachment) {
      throw new Error("Attachment not found or access denied");
    }

    // Get container client
    const containerClient = this.blobServiceClient!.getContainerClient(
      this.containerName!,
    );

    // Get blob client
    const blobClient = containerClient.getBlobClient(attachment.fileKey);

    // Generate SAS token for download (read permission)
    const expiresOn = new Date();
    expiresOn.setMinutes(expiresOn.getMinutes() + 30); // 30 minutes expiry

    // Create fresh credential for SAS token generation
    const sharedKeyCredential = new StorageSharedKeyCredential(
      this.accountName,
      this.accountKey,
    );

    const sasOptions = {
      containerName: this.containerName!,
      blobName: attachment.fileKey,
      permissions: BlobSASPermissions.parse("r"), // read permission
      startsOn: new Date(),
      expiresOn: expiresOn,
    };

    const sasToken = generateBlobSASQueryParameters(
      sasOptions,
      sharedKeyCredential,
    ).toString();

    const signedUrl = new URL(blobClient.url);
    signedUrl.search = sasToken;

    return {
      downloadUrl: signedUrl.toString(),
      fileInfo: {
        id: attachment.id,
        fileName: attachment.fileName,
        contentType: attachment.contentType,
        size: attachment.size,
        createdAt: attachment.createdAt,
        uploadedAt: attachment.uploadedAt,
      },
    };
  }

  private getFileExtension(fileName: string): string {
    const lastDotIndex = fileName.lastIndexOf(".");
    return lastDotIndex !== -1 ? fileName.substring(lastDotIndex) : "";
  }

  private getContentTypeFromFileName(fileName: string): string {
    const extension = this.getFileExtension(fileName).toLowerCase();

    // Support Word document, email, and PDF formats
    const mimeTypes: { [key: string]: string } = {
      ".doc": "application/msword",
      ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".msg": "application/vnd.ms-outlook",
      ".eml": "message/rfc822",
      ".pdf": "application/pdf",
    };

    return mimeTypes[extension] || "application/octet-stream";
  }

  private getCacheKey(attachmentId: string, userId: string): string {
    return `attachment_${userId}_${attachmentId}`;
  }

  async extractContentFromFile(
    response: Response,
    contentType: string,
    fileName: string,
    attachmentId: string,
    userId: string,
  ): Promise<string> {
    // Check Redis cache first
    if (this.redis && userId) {
      const cacheKey = this.getCacheKey(attachmentId, userId);
      const cachedContent = await this.redis.get(cacheKey);
      if (cachedContent) {
        return cachedContent;
      }
    }

    let extractedContent: string;

    if (
      contentType.includes(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ) ||
      fileName.toLowerCase().endsWith(".docx")
    ) {
      extractedContent = await this.extractDocxContent(response, fileName);
    } else if (
      contentType.includes("application/pdf") ||
      fileName.toLowerCase().endsWith(".pdf")
    ) {
      extractedContent = await this.extractPdfContent(response, fileName);
    } else {
      try {
        extractedContent = await response.text();
      } catch {
        extractedContent = "";
      }
    }

    if (this.redis && userId && extractedContent) {
      const cacheKey = this.getCacheKey(attachmentId, userId);
      await this.redis.setex(cacheKey, 21600, extractedContent); // 6 hours = 21600 seconds
    }

    return extractedContent;
  }

  private async extractDocxContent(
    response: Response,
    fileName: string,
  ): Promise<string> {
    try {
      const arrayBuffer = await response.arrayBuffer();

      const buffer = Buffer.from(arrayBuffer);
      const result = await mammoth.convertToHtml({ buffer });

      if (result.value) {
        return result.value;
      } else {
        return `[DOCX Document: ${fileName} - No content found]`;
      }
    } catch (error) {
      console.error(`Error extracting DOCX content from ${fileName}:`, error);
      return `[Error extracting DOCX content from ${fileName}: ${error instanceof Error ? error.message : "Unknown error"}]`;
    }
  }

  private async extractPdfContent(
    response: Response,
    fileName: string,
  ): Promise<string> {
    try {
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // First, try to extract text using pdfium (normal PDF reader)
      const extractedText = await this.extractTextWithPdfium(buffer);

      // Calculate density (character count / page count)
      const pageCount = await this.getPdfPageCount(buffer);
      const density = extractedText.length / pageCount;

      // If density is less than 750, use Azure OCR
      if (density < 750) {
        return await this.extractTextWithAzureOcr(response.url);
      }

      return extractedText;
    } catch (error) {
      console.error(`Error extracting PDF content from ${fileName}:`, error);
      return `[Error extracting PDF content from ${fileName}: ${error instanceof Error ? error.message : "Unknown error"}]`;
    }
  }

  private async extractTextWithPdfium(buffer: Buffer): Promise<string> {
    try {
      const data = await pdf(buffer);
      const pageCount = data.numpages;
      const text = data.text;

      // If we have page information, add page markers
      // Note: pdf-parse doesn't provide per-page text directly,
      // so we'll estimate page boundaries by dividing text length by page count
      if (pageCount > 1 && text.length > 0) {
        const avgCharsPerPage = Math.ceil(text.length / pageCount);
        const lines = text.split("\n");
        const pages: string[] = [];
        let currentPage = 1;
        let currentPageText: string[] = [];
        let currentPageCharCount = 0;

        for (const line of lines) {
          currentPageText.push(line);
          currentPageCharCount += line.length + 1; // +1 for newline

          // If we've exceeded average chars per page, start a new page
          if (
            currentPageCharCount >= avgCharsPerPage &&
            currentPage < pageCount
          ) {
            pages.push(`[Page ${currentPage}]\n${currentPageText.join("\n")}`);
            currentPage++;
            currentPageText = [];
            currentPageCharCount = 0;
          }
        }

        // Add remaining text to last page
        if (currentPageText.length > 0) {
          pages.push(`[Page ${currentPage}]\n${currentPageText.join("\n")}`);
        }

        return pages.join("\n\n");
      }

      // Single page or no text - just add page marker
      return pageCount === 1 ? `[Page 1]\n${text}` : text;
    } catch (error) {
      console.error("Error extracting text with pdf-parse:", error);
      return "";
    }
  }

  private async getPdfPageCount(buffer: Buffer): Promise<number> {
    try {
      const data = await pdf(buffer);
      return data.numpages;
    } catch (error) {
      console.error("Error getting PDF page count:", error);
      return 1; // Fallback to 1 page if extraction fails
    }
  }

  private async extractTextWithAzureOcr(documentUrl: string): Promise<string> {
    try {
      const ocrApiUrl =
        env.AZURE_OCR_API_URL ||
        "https://lucio-pdf-ocr-function.azurewebsites.net/api/function_app";
      const apiKey = env.AZURE_OCR_API_KEY;
      const xApiKey = env.AZURE_OCR_X_API_KEY;

      if (!apiKey || !xApiKey) {
        throw new Error(
          "Azure OCR API keys not configured in environment variables",
        );
      }

      const response = await fetch(`${ocrApiUrl}?code=${apiKey}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": xApiKey,
        },
        body: JSON.stringify({
          url: documentUrl,
        }),
      });

      if (!response.ok) {
        throw new Error(
          `Azure OCR API error: ${response.status} ${response.statusText}`,
        );
      }

      const result = await response.json();
      // Handle the Azure OCR response format
      if (result.success && result.pages && Array.isArray(result.pages)) {
        // Join all pages into a single text string with page markers
        const extractedText = result.pages
          .map((pageText: string, index: number) => {
            return `[Page ${index + 1}]\n${pageText}`;
          })
          .join("\n\n");
        return extractedText;
      }

      // Fallback to other possible response formats
      const fallbackText = result.text || result.content || "";
      // If we have page count info, try to add page markers
      if (result.pageCount && result.pageCount > 1 && fallbackText) {
        // Simple approach: add page marker at the start
        return `[Page 1]\n${fallbackText}`;
      }
      return fallbackText;
    } catch (error) {
      console.error("Error calling Azure OCR API:", error);
      return `[Error calling Azure OCR: ${error instanceof Error ? error.message : "Unknown error"}]`;
    }
  }

  async getAttachmentPrompts(
    attachmentIds: string[],
    userId: string,
  ): Promise<string> {
    if (!attachmentIds.length) {
      return "";
    }

    const attachmentPrompts = await Promise.all(
      attachmentIds.map(async (id) => {
        try {
          // Get attachment to check if we have a converted PDF
          const attachment = await this.db.attachment.findFirst({
            where: {
              id: id,
              userId: userId,
              status: { not: "deleted" },
            },
          });

          if (!attachment) {
            return "";
          }

          // Use converted PDF if available, otherwise use original file
          let fileKey = attachment.fileKey;
          let contentType = attachment.contentType;
          let fileName = attachment.fileName;

          // Type assertion needed until TS server picks up new Prisma types
          const attachmentWithConversion = attachment as any;

          if (
            attachmentWithConversion.convertedPdfFileKey &&
            attachmentWithConversion.conversionStatus === "completed"
          ) {
            fileKey = attachmentWithConversion.convertedPdfFileKey;
            contentType = "application/pdf";
            fileName = attachment.fileName.replace(
              /\.(msg|eml|docx)$/i,
              ".pdf",
            );
          }

          // Get download URL for the file (converted PDF or original)
          const containerClient = this.blobServiceClient!.getContainerClient(
            this.containerName!,
          );
          const blobClient = containerClient.getBlobClient(fileKey);

          // Generate SAS token for download (read permission)
          const expiresOn = new Date();
          expiresOn.setMinutes(expiresOn.getMinutes() + 30); // 30 minutes expiry

          const sasOptions = {
            containerName: this.containerName!,
            blobName: fileKey,
            permissions: BlobSASPermissions.parse("r"), // read permission
            startsOn: new Date(),
            expiresOn: expiresOn,
          };

          const sasToken = generateBlobSASQueryParameters(
            sasOptions,
            this.blobServiceClient!.credential as StorageSharedKeyCredential,
          ).toString();

          const signedUrl = new URL(blobClient.url);
          signedUrl.search = sasToken;

          const response = await fetch(signedUrl.toString());

          if (!response.ok) {
            console.error(
              `Failed to fetch attachment ${id}: ${response.statusText}`,
            );
            return `<context-document filename="${fileName}"><attachment id="${id}" fileName="${fileName}" error="Failed to fetch content"></attachment></context-document>`;
          }

          const content = await this.extractContentFromFile(
            response,
            contentType,
            fileName,
            id,
            userId,
          );
          return `<context-document filename="${fileName}">
                    <attachment id="${id}"
                                fileName="${fileName}"
                                contentType="${contentType}"
                                size="${attachment.size}">
                        ${content}
                    </attachment>
                  </context-document>`;
        } catch (error) {
          console.error(`Error processing attachment ${id}:`, error);
          return "";
        }
      }),
    );

    return `<context-documents>
      ${attachmentPrompts.join("\n")}
    </context-documents>`;
  }

  /**
   * Check if a file needs conversion to PDF (MSG or EML files)
   */
  private needsConversion(fileName: string): boolean {
    const extension = this.getFileExtension(fileName).toLowerCase();
    return (
      extension === ".msg" || extension === ".eml" || extension === ".docx"
    );
  }

  /**
   * Convert MSG or EML file to PDF in the background
   */
  private async convertToPdfAsync(
    attachmentId: string,
    userId: string,
    originalFileKey: string,
  ): Promise<void> {
    try {
      // Update status to converting
      await this.db.attachment.update({
        where: {
          id: attachmentId,
          userId: userId,
        },
        data: {
          conversionStatus: "converting",
        } as any, // Type assertion needed until TS server picks up new Prisma types
      });

      // Download the original file from Azure
      const containerClient = this.blobServiceClient!.getContainerClient(
        this.containerName!,
      );
      const originalBlobClient = containerClient.getBlobClient(originalFileKey);

      // Get the original file
      const downloadResponse = await originalBlobClient.download();

      // Convert Node.js Readable stream to Buffer
      const chunks: Buffer[] = [];
      const stream = downloadResponse.readableStreamBody!;

      const buffer = await new Promise<Buffer>((resolve, reject) => {
        stream.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
        });

        stream.on("end", () => {
          resolve(Buffer.concat(chunks));
        });

        stream.on("error", reject);
      });

      // Process conversion
      await this.processConversion(
        buffer,
        originalFileKey,
        attachmentId,
        userId,
      );
    } catch (error) {
      console.error(
        `Error converting attachment ${attachmentId} to PDF:`,
        error,
      );

      // Update status to failed
      try {
        await this.db.attachment.update({
          where: {
            id: attachmentId,
            userId: userId,
          },
          data: {
            conversionStatus: "failed",
          } as any, // Type assertion needed until TS server picks up new Prisma types
        });
      } catch (updateError) {
        console.error(
          `Error updating conversion status to failed:`,
          updateError,
        );
      }
    }
  }

  /**
   * Process conversion from buffer to PDF and upload
   */
  private async processConversion(
    buffer: Buffer,
    originalFileKey: string,
    attachmentId: string,
    userId: string,
  ): Promise<void> {
    // Determine file type and convert to PDF
    const fileExtension = originalFileKey
      .substring(originalFileKey.lastIndexOf("."))
      .toLowerCase();

    let pdfBuffer: Buffer | undefined;

    // Use LibreOffice for all conversions (EML, MSG, DOCX)
    // LibreOffice supports EML/MSG files and works in Docker (including ARM64)
    if (
      fileExtension === ".eml" ||
      fileExtension === ".msg" ||
      fileExtension === ".docx"
    ) {
      console.log(
        `${fileExtension} conversion using LibreOffice (buffer size: ${buffer.length} bytes)`,
      );
      const libreofficeConvert = await import("libreoffice-convert");
      const convert = libreofficeConvert.convert;

      // Convert buffer to PDF buffer using LibreOffice
      // Format should be "pdf" (without dot) for libreoffice-convert
      // Add timeout to prevent hanging (30 seconds)
      pdfBuffer = await Promise.race([
        new Promise<Buffer>((resolve, reject) => {
          convert(
            buffer,
            "pdf",
            undefined,
            (err: Error | null, result: Buffer) => {
              if (err) {
                console.error(
                  `LibreOffice conversion error for ${fileExtension}:`,
                  err,
                );
                reject(err);
              } else if (!result || result.length === 0) {
                reject(
                  new Error(
                    `LibreOffice conversion returned empty result for ${fileExtension}`,
                  ),
                );
              } else {
                console.log(
                  `${fileExtension} conversion successful (PDF size: ${result.length} bytes)`,
                );
                resolve(result);
              }
            },
          );
        }),
        new Promise<Buffer>((_, reject) => {
          setTimeout(() => {
            reject(
              new Error(
                `LibreOffice conversion timeout for ${fileExtension} (30s)`,
              ),
            );
          }, 30000);
        }),
      ]);
    } else {
      throw new Error(`Unsupported file type for conversion: ${fileExtension}`);
    }

    if (!pdfBuffer) {
      throw new Error("Failed to convert file to PDF");
    }

    // Generate new file key for converted PDF
    const convertedPdfFileKey = `${userId}/${uuidv4()}.pdf`;

    // Upload converted PDF to Azure
    const containerClient = this.blobServiceClient!.getContainerClient(
      this.containerName!,
    );
    const pdfBlobClient = containerClient.getBlobClient(convertedPdfFileKey);
    const pdfBlockBlobClient = pdfBlobClient.getBlockBlobClient();
    await pdfBlockBlobClient.upload(pdfBuffer, pdfBuffer.length, {
      blobHTTPHeaders: {
        blobContentType: "application/pdf",
      },
    });

    // Update attachment with converted PDF file key
    await this.db.attachment.update({
      where: {
        id: attachmentId,
        userId: userId,
      },
      data: {
        convertedPdfFileKey: convertedPdfFileKey,
        conversionStatus: "completed",
        convertedAt: new Date(),
      } as any, // Type assertion needed until TS server picks up new Prisma types
    });
  }
}

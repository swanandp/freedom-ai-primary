import { PrismaClient } from "@prisma/client";

class AuthService {
  constructor(private db: PrismaClient) {}

  public async createUser(userId: string, email?: string, name?: string) {
    // Create new user
    return await this.db.user.create({
      data: {
        userId,
        email,
        name,
      },
    });
  }

  public async createOrganization(orgId: string) {
    // Create new organization
    return await this.db.organization.create({
      data: {
        orgId,
      },
    });
  }

  public async createMembership(
    userId: string,
    organizationId: string,
    role?: string,
    status?: string,
  ) {
    // Create new membership
    return await this.db.membership.create({
      data: {
        userId,
        organizationId,
        role: role || "member",
        status: status || "active",
      },
    });
  }

  public async updateMembership(
    userId: string,
    organizationId: string,
    role?: string,
    status?: string,
  ) {
    // Update existing membership
    return await this.db.membership.update({
      where: {
        userId_organizationId: {
          userId,
          organizationId,
        },
      },
      data: {
        role: role || "member",
        status: status || "active",
        updatedAt: new Date(),
      },
    });
  }

  public async processUserFromSuperTokens(
    userId: string,
    organizationId: string,
    email?: string,
    name?: string,
  ) {
    // Check if user already exists
    let user = await this.getUserBySuperTokenId(userId);
    if (!user) {
      user = await this.createUser(userId, email, name);
    }

    // Check if organization already exists
    let organization = await this.db.organization.findUnique({
      where: { orgId: organizationId },
    });
    if (!organization) {
      organization = await this.createOrganization(organizationId);
    }

    // Check if membership already exists
    let membership = await this.db.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: organization.id,
        },
      },
    });
    if (!membership) {
      membership = await this.createMembership(
        user.id,
        organization.id,
        "member", //Currently we have only one role - member
        "active",
      );
    }

    return {
      user,
      organization,
      membership,
    };
  }

  public async getUserWithOrganization(userId: string) {
    return await this.db.user.findUnique({
      where: { userId },
      include: {
        memberships: {
          where: { status: "active" },
          include: { organization: true },
        },
      },
    });
  }

  public async getUserById(userId: string) {
    return await this.db.user.findUnique({
      where: { userId },
    });
  }

  public async getUserBySuperTokenId(superTokenId: string) {
    return await this.db.user.findUnique({
      where: { userId: superTokenId },
    });
  }
}

export default AuthService;

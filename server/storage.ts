import { type User, type InsertUser, type Project, type InsertProject, projects, type ReferenceImage, type InsertReferenceImage, referenceImages } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Project methods — userId is optional for backward compat (local dev w/o auth)
  getProjects(userId?: string): Promise<Project[]>;
  getProject(id: string, userId?: string): Promise<Project | undefined>;
  createProject(project: InsertProject, userId?: string): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>, userId?: string): Promise<Project | undefined>;
  deleteProject(id: string, userId?: string): Promise<boolean>;

  // Reference image methods
  getReferenceImages(projectId: string, userId?: string): Promise<ReferenceImage[]>;
  createReferenceImage(image: InsertReferenceImage, userId?: string): Promise<ReferenceImage>;
  updateReferenceImage(id: string, data: { category?: string; linkedSceneIds?: string[] }, userId?: string): Promise<ReferenceImage | undefined>;
  linkReferenceToScene(imageId: string, sceneId: string, userId?: string): Promise<ReferenceImage | undefined>;
  unlinkReferenceFromScene(imageId: string, sceneId: string, userId?: string): Promise<ReferenceImage | undefined>;
  deleteReferenceImage(id: string, userId?: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    return undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    return { ...insertUser, id };
  }

  async getProjects(userId?: string): Promise<Project[]> {
    if (userId) {
      return await db!.select().from(projects)
        .where(eq(projects.userId, userId))
        .orderBy(desc(projects.updatedAt));
    }
    // No userId — return all (local dev mode)
    return await db!.select().from(projects).orderBy(desc(projects.updatedAt));
  }

  async getProject(id: string, userId?: string): Promise<Project | undefined> {
    if (userId) {
      const result = await db!.select().from(projects)
        .where(and(eq(projects.id, id), eq(projects.userId, userId)));
      return result[0];
    }
    const result = await db!.select().from(projects).where(eq(projects.id, id));
    return result[0];
  }

  async createProject(project: InsertProject, userId?: string): Promise<Project> {
    const values = userId ? { ...project, userId } : project;
    const result = await db!.insert(projects).values(values).returning();
    return result[0];
  }

  async updateProject(id: string, project: Partial<InsertProject>, userId?: string): Promise<Project | undefined> {
    const condition = userId
      ? and(eq(projects.id, id), eq(projects.userId, userId))
      : eq(projects.id, id);
    const result = await db!
      .update(projects)
      .set({ ...project, updatedAt: new Date() })
      .where(condition!)
      .returning();
    return result[0];
  }

  async deleteProject(id: string, userId?: string): Promise<boolean> {
    const condition = userId
      ? and(eq(projects.id, id), eq(projects.userId, userId))
      : eq(projects.id, id);
    const result = await db!.delete(projects).where(condition!).returning();
    return result.length > 0;
  }

  async getReferenceImages(projectId: string, userId?: string): Promise<ReferenceImage[]> {
    if (userId) {
      return await db!.select().from(referenceImages)
        .where(and(eq(referenceImages.projectId, projectId), eq(referenceImages.userId, userId)));
    }
    return await db!.select().from(referenceImages).where(eq(referenceImages.projectId, projectId));
  }

  async createReferenceImage(image: InsertReferenceImage, userId?: string): Promise<ReferenceImage> {
    const values = userId ? { ...image, userId } : image;
    const result = await db!.insert(referenceImages).values(values).returning();
    return result[0];
  }

  async updateReferenceImage(id: string, data: { category?: string; linkedSceneIds?: string[] }, userId?: string): Promise<ReferenceImage | undefined> {
    const condition = userId
      ? and(eq(referenceImages.id, id), eq(referenceImages.userId, userId))
      : eq(referenceImages.id, id);
    const result = await db!
      .update(referenceImages)
      .set(data)
      .where(condition!)
      .returning();
    return result[0];
  }

  async linkReferenceToScene(imageId: string, sceneId: string, userId?: string): Promise<ReferenceImage | undefined> {
    const condition = userId
      ? and(eq(referenceImages.id, imageId), eq(referenceImages.userId, userId))
      : eq(referenceImages.id, imageId);
    const images = await db!.select().from(referenceImages).where(condition!);
    if (images.length === 0) return undefined;

    const image = images[0];
    const currentIds = image.linkedSceneIds || [];

    if (!currentIds.includes(sceneId)) {
      const result = await db!
        .update(referenceImages)
        .set({ linkedSceneIds: [...currentIds, sceneId] })
        .where(condition!)
        .returning();
      return result[0];
    }
    return image;
  }

  async unlinkReferenceFromScene(imageId: string, sceneId: string, userId?: string): Promise<ReferenceImage | undefined> {
    const condition = userId
      ? and(eq(referenceImages.id, imageId), eq(referenceImages.userId, userId))
      : eq(referenceImages.id, imageId);
    const images = await db!.select().from(referenceImages).where(condition!);
    if (images.length === 0) return undefined;

    const image = images[0];
    const currentIds = image.linkedSceneIds || [];

    const result = await db!
      .update(referenceImages)
      .set({ linkedSceneIds: currentIds.filter((id: string) => id !== sceneId) })
      .where(condition!)
      .returning();
    return result[0];
  }

  async deleteReferenceImage(id: string, userId?: string): Promise<boolean> {
    const condition = userId
      ? and(eq(referenceImages.id, id), eq(referenceImages.userId, userId))
      : eq(referenceImages.id, id);
    const result = await db!.delete(referenceImages).where(condition!).returning();
    return result.length > 0;
  }
}

// In-memory fallback when database is unavailable
export class InMemoryStorage implements IStorage {
  private projectStore: Map<string, Project> = new Map();
  private refImageStore: Map<string, ReferenceImage> = new Map();

  async getUser(_id: string): Promise<User | undefined> { return undefined; }
  async getUserByUsername(_username: string): Promise<User | undefined> { return undefined; }
  async createUser(insertUser: InsertUser): Promise<User> {
    return { ...insertUser, id: randomUUID() };
  }

  async getProjects(userId?: string): Promise<Project[]> {
    let all = Array.from(this.projectStore.values());
    if (userId) all = all.filter(p => p.userId === userId);
    return all.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  async getProject(id: string, userId?: string): Promise<Project | undefined> {
    const p = this.projectStore.get(id);
    if (p && userId && p.userId !== userId) return undefined;
    return p;
  }

  async createProject(project: InsertProject, userId?: string): Promise<Project> {
    const id = randomUUID();
    const now = new Date();
    const full: Project = {
      id,
      userId: userId ?? null,
      name: project.name,
      productName: project.productName,
      businessDescription: project.businessDescription,
      scriptFormat: project.scriptFormat ?? "vsl",
      scriptLength: project.scriptLength ?? "10",
      visualStyle: project.visualStyle ?? "cinematic",
      location: project.location ?? null,
      clientId: project.clientId ?? null,
      aspectRatio: project.aspectRatio ?? "landscape",
      brandContext: project.brandContext ?? null,
      elements: project.elements ?? null,
      script: project.script ?? null,
      storyboard: project.storyboard ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.projectStore.set(id, full);
    return full;
  }

  async updateProject(id: string, project: Partial<InsertProject>, userId?: string): Promise<Project | undefined> {
    const existing = this.projectStore.get(id);
    if (!existing) return undefined;
    if (userId && existing.userId !== userId) return undefined;
    const updated = { ...existing, ...project, updatedAt: new Date() } as Project;
    this.projectStore.set(id, updated);
    return updated;
  }

  async deleteProject(id: string, userId?: string): Promise<boolean> {
    const existing = this.projectStore.get(id);
    if (userId && existing?.userId !== userId) return false;
    return this.projectStore.delete(id);
  }

  async getReferenceImages(projectId: string, userId?: string): Promise<ReferenceImage[]> {
    let all = Array.from(this.refImageStore.values()).filter(r => r.projectId === projectId);
    if (userId) all = all.filter(r => r.userId === userId);
    return all;
  }

  async createReferenceImage(image: InsertReferenceImage, userId?: string): Promise<ReferenceImage> {
    const id = randomUUID();
    const now = new Date();
    const full: ReferenceImage = {
      id,
      userId: userId ?? null,
      projectId: image.projectId,
      objectPath: image.objectPath,
      filename: image.filename,
      contentType: image.contentType ?? null,
      category: image.category ?? "global",
      linkedSceneIds: image.linkedSceneIds ?? [],
      createdAt: now,
    };
    this.refImageStore.set(id, full);
    return full;
  }

  async updateReferenceImage(id: string, data: { category?: string; linkedSceneIds?: string[] }, userId?: string): Promise<ReferenceImage | undefined> {
    const existing = this.refImageStore.get(id);
    if (!existing) return undefined;
    if (userId && existing.userId !== userId) return undefined;
    const updated = { ...existing, ...data };
    this.refImageStore.set(id, updated);
    return updated;
  }

  async linkReferenceToScene(imageId: string, sceneId: string, userId?: string): Promise<ReferenceImage | undefined> {
    const image = this.refImageStore.get(imageId);
    if (!image) return undefined;
    if (userId && image.userId !== userId) return undefined;
    const currentIds = image.linkedSceneIds || [];
    if (!currentIds.includes(sceneId)) {
      image.linkedSceneIds = [...currentIds, sceneId];
      this.refImageStore.set(imageId, image);
    }
    return image;
  }

  async unlinkReferenceFromScene(imageId: string, sceneId: string, userId?: string): Promise<ReferenceImage | undefined> {
    const image = this.refImageStore.get(imageId);
    if (!image) return undefined;
    if (userId && image.userId !== userId) return undefined;
    image.linkedSceneIds = (image.linkedSceneIds || []).filter((id: string) => id !== sceneId);
    this.refImageStore.set(imageId, image);
    return image;
  }

  async deleteReferenceImage(id: string, userId?: string): Promise<boolean> {
    const existing = this.refImageStore.get(id);
    if (userId && existing?.userId !== userId) return false;
    return this.refImageStore.delete(id);
  }
}

// Mutable storage reference — starts as DatabaseStorage, swaps to InMemory on failure
let _storage: IStorage;

if (db) {
  console.log("📦 Trying PostgreSQL database storage...");
  _storage = new DatabaseStorage();

  // Fire-and-forget connection test — swap to InMemory if DB is unreachable
  db.select().from(projects).limit(1)
    .then(() => {
      console.log("✓ Database connection verified");
    })
    .catch((err: unknown) => {
      console.warn("⚠️  Database unreachable — switching to in-memory storage:", (err as Error).message);
      _storage = new InMemoryStorage();
    });
} else {
  console.log("📦 Using in-memory storage (projects won't persist across restarts)");
  _storage = new InMemoryStorage();
}

// Proxy that always delegates to current _storage (handles late swap)
export const storage: IStorage = new Proxy({} as IStorage, {
  get(_target, prop) {
    return (_storage as any)[prop];
  },
});

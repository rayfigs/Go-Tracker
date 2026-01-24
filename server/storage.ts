import { type User, type InsertUser, type Project, type InsertProject, projects, type ReferenceImage, type InsertReferenceImage, referenceImages } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Project methods
  getProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;
  
  // Reference image methods
  getReferenceImages(projectId: string): Promise<ReferenceImage[]>;
  createReferenceImage(image: InsertReferenceImage): Promise<ReferenceImage>;
  updateReferenceImage(id: string, data: { category?: string; linkedSceneIds?: string[] }): Promise<ReferenceImage | undefined>;
  linkReferenceToScene(imageId: string, sceneId: string): Promise<ReferenceImage | undefined>;
  unlinkReferenceFromScene(imageId: string, sceneId: string): Promise<ReferenceImage | undefined>;
  deleteReferenceImage(id: string): Promise<boolean>;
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

  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(desc(projects.updatedAt));
  }

  async getProject(id: string): Promise<Project | undefined> {
    const result = await db.select().from(projects).where(eq(projects.id, id));
    return result[0];
  }

  async createProject(project: InsertProject): Promise<Project> {
    const result = await db.insert(projects).values(project).returning();
    return result[0];
  }

  async updateProject(id: string, project: Partial<InsertProject>): Promise<Project | undefined> {
    const result = await db
      .update(projects)
      .set({ ...project, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return result[0];
  }

  async deleteProject(id: string): Promise<boolean> {
    const result = await db.delete(projects).where(eq(projects.id, id)).returning();
    return result.length > 0;
  }

  async getReferenceImages(projectId: string): Promise<ReferenceImage[]> {
    return await db.select().from(referenceImages).where(eq(referenceImages.projectId, projectId));
  }

  async createReferenceImage(image: InsertReferenceImage): Promise<ReferenceImage> {
    const result = await db.insert(referenceImages).values(image).returning();
    return result[0];
  }

  async updateReferenceImage(id: string, data: { category?: string; linkedSceneIds?: string[] }): Promise<ReferenceImage | undefined> {
    const result = await db
      .update(referenceImages)
      .set(data)
      .where(eq(referenceImages.id, id))
      .returning();
    return result[0];
  }

  async linkReferenceToScene(imageId: string, sceneId: string): Promise<ReferenceImage | undefined> {
    // Get current image
    const images = await db.select().from(referenceImages).where(eq(referenceImages.id, imageId));
    if (images.length === 0) return undefined;
    
    const image = images[0];
    const currentIds = image.linkedSceneIds || [];
    
    // Add scene ID if not already linked
    if (!currentIds.includes(sceneId)) {
      const result = await db
        .update(referenceImages)
        .set({ linkedSceneIds: [...currentIds, sceneId] })
        .where(eq(referenceImages.id, imageId))
        .returning();
      return result[0];
    }
    return image;
  }

  async unlinkReferenceFromScene(imageId: string, sceneId: string): Promise<ReferenceImage | undefined> {
    // Get current image
    const images = await db.select().from(referenceImages).where(eq(referenceImages.id, imageId));
    if (images.length === 0) return undefined;
    
    const image = images[0];
    const currentIds = image.linkedSceneIds || [];
    
    // Remove scene ID
    const result = await db
      .update(referenceImages)
      .set({ linkedSceneIds: currentIds.filter((id: string) => id !== sceneId) })
      .where(eq(referenceImages.id, imageId))
      .returning();
    return result[0];
  }

  async deleteReferenceImage(id: string): Promise<boolean> {
    const result = await db.delete(referenceImages).where(eq(referenceImages.id, id)).returning();
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();

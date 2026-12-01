import { Injectable } from '@nestjs/common';
import { connectToDatabase } from '../../lib/mongodb';
import { ObjectId } from 'mongodb';

@Injectable()
export class PermissionsService {
  private collectionName = 'Permissions';

  private normalizeScope(scope?: string): 'system' | 'clpi' {
    return String(scope || '').trim().toLowerCase() === 'clpi' ? 'clpi' : 'system';
  }

  async getAll(scope?: string) {
    const { db } = await connectToDatabase();
    const filter: any = {};

    if (scope === 'clpi') {
      filter.scope = 'clpi';
    } else if (scope === 'system') {
      filter.$or = [{ scope: 'system' }, { scope: { $exists: false } }, { scope: null }];
    }

    return await db.collection(this.collectionName).find(filter).sort({ order: 1 }).toArray();
  }

  async getById(id: string) {
    const { db } = await connectToDatabase();
    return await db.collection(this.collectionName).findOne({ _id: new ObjectId(id) });
  }

  async create(data: {
    name: string;
    description?: string;
    order?: number;
    scope?: string;
    permissions?: string[];
  }) {
    const { db } = await connectToDatabase();
    const scope = this.normalizeScope(data.scope);
    const newGroup = {
      name: data.name,
      description: data.description || '',
      order: Number(data.order) || 1,
      scope,
      permissions: Array.isArray(data.permissions) ? data.permissions : [],
      createdAt: new Date(),
    };
    const result = await db.collection(this.collectionName).insertOne(newGroup);
    return { _id: result.insertedId, ...newGroup };
  }

  async update(id: string, data: any) {
    const { db } = await connectToDatabase();
    const updateDoc: any = {};

    if (data.name !== undefined) updateDoc.name = data.name;
    if (data.description !== undefined) updateDoc.description = data.description;
    if (data.order !== undefined) updateDoc.order = Number(data.order);
    if (data.scope !== undefined) updateDoc.scope = this.normalizeScope(data.scope);
    if (data.permissions !== undefined) {
      updateDoc.permissions = Array.isArray(data.permissions) ? data.permissions : [];
    }

    const result = await db.collection(this.collectionName).findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateDoc },
      { returnDocument: 'after' }
    );
    return result;
  }

  async delete(id: string) {
    const { db } = await connectToDatabase();
    return await db.collection(this.collectionName).deleteOne({ _id: new ObjectId(id) });
  }
}
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { connectToDatabase } from '../../lib/mongodb';
import { ObjectId } from 'mongodb';
import * as jwt from 'jsonwebtoken';

export type ClpiAction = 'view' | 'create' | 'edit' | 'delete';

export const CLPI_PERM_META_KEY = 'clpi_required_permission';
export const RequireClpiPermission = (moduleId: string, action: ClpiAction = 'view') =>
  SetMetadata(CLPI_PERM_META_KEY, { moduleId, action });

@Injectable()
export class ClpiPermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  private extractUserId(req: any): string {
    const headerId = req?.headers?.['x-user-id'];
    if (headerId) return String(headerId).trim();

    const authHeader = req?.headers?.['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded: any = jwt.decode(authHeader.substring(7));
        if (decoded) {
          return String(decoded._id || decoded.user_id || decoded.id || decoded.sub || '').trim();
        }
      } catch {}
    }
    return '';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<{ moduleId: string; action: ClpiAction }>(
      CLPI_PERM_META_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (!required) return true;

    const req = context.switchToHttp().getRequest();
    const userId = this.extractUserId(req);
    if (!userId) {
      throw new ForbiddenException('Bạn chưa đăng nhập hoặc thiếu thông tin định danh tài khoản.');
    }

    const { db } = await connectToDatabase();
    const conditions: any[] = [{ _id: userId }, { student_id: userId }, { username: userId }];
    if (ObjectId.isValid(userId)) {
      conditions.push({ _id: new ObjectId(userId) });
    }

    let accDoc: any = await db.collection('Accounts').findOne({ $or: conditions });
    let userDoc: any = await db.collection('Users').findOne({ $or: conditions });

    if (!accDoc && userDoc) {
      const uid = String(userDoc._id);
      const accConds: any[] = [{ user_id: uid }, { nhan_su_id: uid }, { personnel_id: uid }];
      if (ObjectId.isValid(uid)) {
        const oid = new ObjectId(uid);
        accConds.push({ user_id: oid }, { nhan_su_id: oid }, { personnel_id: oid });
      }
      if (userDoc.username) accConds.push({ username: userDoc.username });
      accDoc = await db.collection('Accounts').findOne({ $or: accConds });
    }

    if (!userDoc && accDoc?.user_id) {
      const linkedConds: any[] = [{ _id: accDoc.user_id }];
      if (ObjectId.isValid(String(accDoc.user_id))) {
        linkedConds.push({ _id: new ObjectId(String(accDoc.user_id)) });
      }
      userDoc = await db.collection('Users').findOne({ $or: linkedConds });
    }

    if (!accDoc && !userDoc) {
      throw new ForbiddenException('Không tìm thấy hồ sơ người dùng trong hệ thống.');
    }

    if (
      accDoc?.role === 'admin' ||
      accDoc?.username === 'admin' ||
      userDoc?.role === 'admin' ||
      userDoc?.username === 'admin'
    ) {
      return true;
    }

    const rawIds: any[] = [];
    if (Array.isArray(accDoc?.clpi_group_ids)) rawIds.push(...accDoc.clpi_group_ids);
    if (Array.isArray(accDoc?.clpiGroupIds)) rawIds.push(...accDoc.clpiGroupIds);
    if (accDoc?.clpi_group_id) rawIds.push(accDoc.clpi_group_id);
    if (accDoc?.clpiGroupId) rawIds.push(accDoc.clpiGroupId);
    if (Array.isArray(userDoc?.clpi_group_ids)) rawIds.push(...userDoc.clpi_group_ids);
    if (userDoc?.clpi_group_id) rawIds.push(userDoc.clpi_group_id);

    const uniqueIds = Array.from(new Set(rawIds.map((id) => String(id).trim()).filter(Boolean)));
    if (uniqueIds.length === 0) {
      throw new ForbiddenException('Tài khoản chưa được gán nhóm quyền module CLPI.');
    }

    const groupConds: any[] = [];
    uniqueIds.forEach((gid) => {
      groupConds.push({ _id: gid }, { id: gid });
      if (ObjectId.isValid(gid)) {
        groupConds.push({ _id: new ObjectId(gid) });
      }
    });

    const groupDocs: any[] = await db
      .collection('Permissions')
      .find({ $or: groupConds })
      .toArray();

    const mergedPerms = Array.from(
      new Set(
        groupDocs.flatMap((g: any) => (Array.isArray(g.permissions) ? g.permissions : []))
      )
    );

    const targetPerm = `${required.moduleId}:${required.action}`;
    const hasExplicit = mergedPerms.some((p) => p.startsWith(`${required.moduleId}:`));
    const hasAccess =
      mergedPerms.includes(targetPerm) || (!hasExplicit && mergedPerms.includes(required.moduleId));

    if (!hasAccess) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập hoặc thực hiện thao tác này trong phân hệ CLPI.'
      );
    }

    return true;
  }
}
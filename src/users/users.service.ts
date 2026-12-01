import { Injectable, NotFoundException, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { connectToDatabase } from '../../lib/mongodb';
import { ObjectId } from 'mongodb';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { ChangePasswordDto } from './dto/change-password.dto';

@Injectable()
export class UsersService {
  private async resolveClpiAccessByAccountOrUser(db: any, userDoc: any, accDoc: any) {
    let account = accDoc;
    if (!account && userDoc) {
      const uid = String(userDoc._id);
      const conds: any[] = [{ user_id: uid }, { nhan_su_id: uid }, { personnel_id: uid }];
      if (ObjectId.isValid(uid)) {
        const oid = new ObjectId(uid);
        conds.push({ user_id: oid }, { nhan_su_id: oid }, { personnel_id: oid });
      }
      if (userDoc.username) conds.push({ username: userDoc.username });
      account = await db.collection('Accounts').findOne({ $or: conds });
    }

    const clpiGroupId = account?.clpi_group_id || account?.clpiGroupId || userDoc?.clpi_group_id || null;
    let clpiGroup: any = null;

    if (clpiGroupId) {
      const gidStr = String(clpiGroupId);
      const gConds: any[] = [{ _id: gidStr }, { id: gidStr }, { key: gidStr }];
      if (ObjectId.isValid(gidStr)) {
        gConds.push({ _id: new ObjectId(gidStr) });
      }
      clpiGroup = await db.collection('Permissions').findOne({ $or: gConds });
    }

    return {
      clpi_group_id: clpiGroupId ? String(clpiGroupId) : null,
      clpi_group_name: clpiGroup?.name || account?.clpi_group_name || '',
      clpi_permissions: Array.isArray(clpiGroup?.permissions) ? clpiGroup.permissions : [],
    };
  }

  async getProfile(userId: string) {
    try {
      const { db } = await connectToDatabase();

      const isObjectId = ObjectId.isValid(userId);
      const queryId = isObjectId ? new ObjectId(userId) : null;

      const userMatchConditions: any[] = [
        { student_id: userId },
        { user_id: userId },
        { username: userId },
      ];
      if (queryId) {
        userMatchConditions.push({ _id: queryId });
      }

      const users = await db.collection('Users').find({
        $or: userMatchConditions,
      }).toArray();

      if (users && users.length > 0) {
        const clpiAccess = await this.resolveClpiAccessByAccountOrUser(db, users[0], null);
        return {
          ...users[0],
          ...clpiAccess,
        };
      }

      const accountMatchConditions: any[] = [
        { user_id: userId },
        { username: userId },
      ];
      if (queryId) {
        accountMatchConditions.push({ _id: queryId });
      }

      const accountData = await db.collection('Accounts').aggregate([
        {
          $match: {
            $or: accountMatchConditions,
          },
        },
        {
          $addFields: {
            user_id_obj: {
              $convert: {
                input: '$user_id',
                to: 'objectId',
                onError: null,
                onNull: null,
              },
            },
          },
        },
        {
          $lookup: {
            from: 'Users',
            localField: 'user_id_obj',
            foreignField: '_id',
            as: 'user_info',
          },
        },
        {
          $unwind: {
            path: '$user_info',
            preserveNullAndEmptyArrays: true,
          },
        },
      ]).toArray();

      if (!accountData || accountData.length === 0) {
        throw new NotFoundException('Không tìm thấy thông tin người dùng');
      }

      const acc = accountData[0];
      const clpiAccess = await this.resolveClpiAccessByAccountOrUser(db, acc.user_info, acc);

      return {
        _id: acc.user_info?._id || acc._id,
        user_id: acc.user_id,
        username: acc.username,
        full_name: acc.user_info?.full_name || acc.username,
        student_id: acc.user_info?.student_id || acc.username,
        class: acc.user_info?.class || 'Chưa cập nhật',
        email: acc.user_info?.email || '',
        personal_email: acc.user_info?.personal_email || '',
        phone: acc.user_info?.phone || '',
        birthday: acc.user_info?.birthday || '',
        image_url: acc.user_info?.image_url || '',
        ...clpiAccess,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Lỗi hệ thống khi lấy thông tin cá nhân');
    }
  }

  async updateProfile(userId: string, updateData: {
    full_name?: string;
    student_id?: string;
    email?: string;
    personal_email?: string;
    class?: string;
    phone?: string;
    birthday?: string;
    image_url?: string;
  }) {
    try {
      const { db } = await connectToDatabase();
      const payload: Record<string, any> = {};

      if (updateData.full_name !== undefined) payload.full_name = updateData.full_name;
      if (updateData.student_id !== undefined) payload.student_id = updateData.student_id;
      if (updateData.email !== undefined) payload.email = updateData.email;
      if (updateData.personal_email !== undefined) payload.personal_email = updateData.personal_email;
      if (updateData.class !== undefined) payload.class = updateData.class;
      if (updateData.phone !== undefined) payload.phone = updateData.phone;
      if (updateData.birthday !== undefined) payload.birthday = updateData.birthday;
      if (updateData.image_url !== undefined) payload.image_url = updateData.image_url;

      const isObjectId = ObjectId.isValid(userId);
      let targetUserId: any = isObjectId ? new ObjectId(userId) : userId;

      if (isObjectId) {
        const acc = await db.collection('Accounts').findOne({ _id: new ObjectId(userId) });
        if (acc && acc.user_id) {
          targetUserId = ObjectId.isValid(acc.user_id) ? new ObjectId(acc.user_id) : acc.user_id;
        }
      }

      await db.collection('Users').updateOne(
        { $or: [{ _id: targetUserId }, { student_id: userId }] },
        { $set: payload },
        { upsert: true }
      );

      return { message: 'Cập nhật thông tin thành công' };
    } catch (error) {
      throw new InternalServerErrorException('Lỗi hệ thống khi cập nhật thông tin');
    }
  }

  async changePassword(userId: string, dto: ChangePasswordDto, req?: any) {
    const oldPassword = dto.oldPassword || (dto as any).currentPassword;
    const newPassword = dto.newPassword;
    const confirmPassword = dto.confirmPassword || (dto as any).confirmNewPassword || newPassword;

    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Mật khẩu xác nhận không trùng khớp');
    }
    if (oldPassword === newPassword) {
      throw new BadRequestException('Mật khẩu mới không được trùng với mật khẩu cũ');
    }

    try {
      const { db } = await connectToDatabase();

      const candidates: string[] = [userId];

      const authHeader = req?.headers?.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const token = authHeader.substring(7);
          const decoded: any = jwt.decode(token);
          if (decoded) {
            if (decoded.username) candidates.push(String(decoded.username));
            if (decoded._id) candidates.push(String(decoded._id));
            if (decoded.user_id) candidates.push(String(decoded.user_id));
            if (decoded.student_id) candidates.push(String(decoded.student_id));
          }
        } catch (e) {}
      }

      if ((dto as any)?.username) {
        candidates.push(String((dto as any).username));
      }

      const orConditions: any[] = [];
      const addedKeys = new Set<string>();

      candidates.filter(Boolean).forEach((c) => {
        const strC = String(c).trim();
        if (!strC || addedKeys.has(strC)) return;
        addedKeys.add(strC);

        orConditions.push({ username: strC });
        orConditions.push({ username: strC.toLowerCase() });
        orConditions.push({ _id: strC });
        orConditions.push({ user_id: strC });
        orConditions.push({ nhan_su_id: strC });
        orConditions.push({ personnel_id: strC });
        orConditions.push({ student_id: strC });
        orConditions.push({ email: strC });

        if (ObjectId.isValid(strC)) {
          const objId = new ObjectId(strC);
          orConditions.push({ _id: objId });
          orConditions.push({ user_id: objId });
          orConditions.push({ nhan_su_id: objId });
          orConditions.push({ personnel_id: objId });
        }
      });

      let account = await db.collection('Accounts').findOne({ $or: orConditions });

      if (!account) {
        const userOrConditions: any[] = [];
        candidates.filter(Boolean).forEach((c) => {
          const strC = String(c).trim();
          userOrConditions.push({ student_id: strC }, { username: strC }, { _id: strC });
          if (ObjectId.isValid(strC)) {
            userOrConditions.push({ _id: new ObjectId(strC) });
          }
        });

        const matchedUser = await db.collection('Users').findOne({ $or: userOrConditions });
        if (matchedUser) {
          const uId = String(matchedUser._id);
          const uSid = matchedUser.student_id;
          const uName = matchedUser.username;

          account = await db.collection('Accounts').findOne({
            $or: [
              { user_id: uId },
              { user_id: ObjectId.isValid(uId) ? new ObjectId(uId) : uId },
              ...(uSid ? [{ student_id: uSid }, { username: uSid }] : []),
              ...(uName ? [{ username: uName }] : []),
            ],
          });
        }
      }

      if (!account) {
        throw new NotFoundException('Không tìm thấy tài khoản');
      }

      const dbPassword = account.password || '';
      let isMatch = false;

      if (dbPassword.startsWith('$2b$') || dbPassword.startsWith('$2a$')) {
        isMatch = await bcrypt.compare(oldPassword, dbPassword);
      } else {
        isMatch = dbPassword === oldPassword;
      }

      if (!isMatch) {
        throw new BadRequestException('Mật khẩu hiện tại không chính xác');
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await db.collection('Accounts').updateOne(
        { _id: account._id },
        {
          $set: {
            password: hashedPassword,
            updatedAt: new Date().toISOString(),
          },
        }
      );

      return { message: 'Đổi mật khẩu thành công' };
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException('Lỗi khi đổi mật khẩu');
    }
  }
}

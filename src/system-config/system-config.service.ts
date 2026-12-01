import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { connectToDatabase } from '../../lib/mongodb';
import { ObjectId } from 'mongodb';
import {
  UpdateSystemConfigDto,
  CreateSystemConfigDto,
  UpdatePositionItemDto,
  CreatePositionGroupDto,
  UpdatePositionGroupDto,
} from './system-config.dto';

@Injectable()
export class SystemConfigService {
  private collectionName = 'BannerConfig';
  private configKey = 'system_parameters';

  private async syncUserPositionRename(db: any, oldName: string, newName: string) {
    const usersWithOldPos = await db
      .collection('Users')
      .find({
        $or: [
          { positions: oldName },
          { position: { $regex: oldName } },
          { chuc_vu: { $regex: oldName } },
        ],
      })
      .toArray();

    for (const user of usersWithOldPos) {
      const currentArr: string[] = Array.isArray(user.positions)
        ? user.positions
        : String(user.position || user.chuc_vu || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

      const updatedArr = currentArr.map((p) => (p === oldName ? newName : p));
      const joined = updatedArr.join(', ');

      await db.collection('Users').updateOne(
        { _id: user._id },
        {
          $set: {
            positions: updatedArr,
            position: joined,
            chuc_vu: joined,
          },
        },
      );
    }
  }

  private async syncUserPositionRemove(db: any, removedName: string) {
    const usersWithPos = await db
      .collection('Users')
      .find({
        $or: [
          { positions: removedName },
          { position: { $regex: removedName } },
          { chuc_vu: { $regex: removedName } },
        ],
      })
      .toArray();

    for (const user of usersWithPos) {
      const currentArr: string[] = Array.isArray(user.positions)
        ? user.positions
        : String(user.position || user.chuc_vu || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

      const updatedArr = currentArr.filter((p) => p !== removedName);
      const joined = updatedArr.join(', ');

      await db.collection('Users').updateOne(
        { _id: user._id },
        {
          $set: {
            positions: updatedArr,
            position: joined,
            chuc_vu: joined,
          },
        },
      );
    }
  }

  async getConfigData() {
    try {
      const { db } = await connectToDatabase();
      const config = await db.collection(this.collectionName).findOne({ key: this.configKey });

      if (!config || !config.value) {
        return {
          years: [],
          academicYears: [],
          semesters: [],
          classBranches: [],
          documents: [],
          positions: [],
          position_groups: [],
          achievements: [],
          formManagers: [],
          contact: {
            address: '',
            email: '',
            fanpage: '',
            introduction: '',
            mission: '',
            vocation: '',
            structure: '',
            softwareIntro: '',
          },
        };
      }

      const rawPositions: string[] = Array.isArray(config.value.positions)
        ? config.value.positions.map((p: any) => (typeof p === 'string' ? p : String(p.name || '')))
        : [];

      const rawGroups = Array.isArray(config.value.position_groups)
        ? config.value.position_groups
        : [];

      const normalizedGroups = rawGroups
        .map((g: any, gIdx: number) => ({
          id: String(g.id || `grp_${gIdx}`),
          name: String(g.name || ''),
          order: Number(g.order ?? gIdx + 1),
          items: (Array.isArray(g.items) ? g.items : [])
            .map((it: any) => {
              const posName = String(it.positionName || it.positionId || '').trim();
              if (!posName || !rawPositions.includes(posName)) return null;
              return {
                positionId: posName,
                positionName: posName,
                order: Number(it.order ?? 1),
              };
            })
            .filter(Boolean)
            .sort((a: any, b: any) => a.order - b.order),
        }))
        .sort((a: any, b: any) => a.order - b.order);

      return {
        ...config.value,
        positions: rawPositions,
        position_groups: normalizedGroups,
        formManagers: config.value.formManagers || config.value.registrationFormManagers || [],
      };
    } catch (error) {
      throw new InternalServerErrorException('Lấy tham số hệ thống thất bại');
    }
  }

  async updateConfigData(data: UpdateSystemConfigDto) {
    try {
      const { db } = await connectToDatabase();

      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      const oldPositions: string[] = Array.isArray(existingDoc?.value?.positions)
        ? existingDoc.value.positions.map((p: any) => (typeof p === 'string' ? p : String(p.name || '')))
        : [];
      const newPositions: string[] = Array.isArray(data.positions)
        ? data.positions.map((p: any) => (typeof p === 'string' ? p : String(p.name || '')))
        : [];

      const currentGroups =
        data.position_groups !== undefined
          ? data.position_groups
          : existingDoc?.value?.position_groups || [];

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            key: this.configKey,
            value: {
              years: data.years || [],
              academicYears: data.academicYears || [],
              semesters: data.semesters || [],
              classBranches: data.classBranches || [],
              documents: data.documents || [],
              positions: newPositions,
              position_groups: currentGroups,
              achievements: data.achievements || [],
              formManagers: data.formManagers || (data as any).registrationFormManagers || [],
              contact: {
                address: data.contact?.address || '',
                email: data.contact?.email || '',
                fanpage: data.contact?.fanpage || '',
                introduction: data.contact?.introduction || '',
                mission: data.contact?.mission || '',
                vocation: data.contact?.vocation || '',
                structure: data.contact?.structure || '',
                softwareIntro: data.contact?.softwareIntro || '',
              },
            },
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );

      if (oldPositions.length === newPositions.length) {
        for (let i = 0; i < oldPositions.length; i++) {
          const oldName = oldPositions[i]?.trim();
          const newName = newPositions[i]?.trim();

          if (oldName && newName && oldName !== newName) {
            await this.syncUserPositionRename(db, oldName, newName);
          }
        }
      }

      return { success: true, message: 'Cập nhật tham số hệ thống thành công' };
    } catch (error) {
      console.error('Lỗi lưu tham số hệ thống:', error);
      throw new InternalServerErrorException('Cập nhật tham số hệ thống thất bại');
    }
  }

  async createPosition(dto: CreateSystemConfigDto) {
    try {
      const { db } = await connectToDatabase();
      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      const cleanName = dto.name.trim();

      const currentPositions: string[] = Array.isArray(existingDoc?.value?.positions)
        ? existingDoc.value.positions.map((p: any) => (typeof p === 'string' ? p : String(p.name || '')))
        : [];

      if (currentPositions.some((p) => p.toLowerCase() === cleanName.toLowerCase())) {
        throw new BadRequestException(`Chức danh "${cleanName}" đã tồn tại!`);
      }

      const insertIdx =
        dto.order && dto.order >= 1 && dto.order <= currentPositions.length
          ? dto.order - 1
          : currentPositions.length;

      const nextPositions = [...currentPositions];
      nextPositions.splice(insertIdx, 0, cleanName);

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            'value.positions': nextPositions,
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );

      return { success: true, name: cleanName };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Lỗi thêm chức danh mới');
    }
  }

  async updatePosition(id: string, dto: UpdatePositionItemDto) {
    try {
      const { db } = await connectToDatabase();
      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      if (!existingDoc?.value) throw new NotFoundException('Không tìm thấy dữ liệu cấu hình');

      const decodeId = decodeURIComponent(id);
      const currentPositions: string[] = Array.isArray(existingDoc.value.positions)
        ? existingDoc.value.positions.map((p: any) => (typeof p === 'string' ? p : String(p.name || '')))
        : [];

      let oldIdx = currentPositions.findIndex((p) => p === decodeId);
      if (oldIdx === -1 && decodeId.startsWith('pos_')) {
        const parts = decodeId.split('_');
        const idxFromPrefix = parseInt(parts[1], 10);
        if (!isNaN(idxFromPrefix) && currentPositions[idxFromPrefix]) {
          oldIdx = idxFromPrefix;
        }
      }
      if (oldIdx === -1) throw new NotFoundException('Không tìm thấy chức danh để cập nhật');

      const oldName = currentPositions[oldIdx];
      const newName = dto.name !== undefined ? dto.name.trim() : oldName;

      if (
        newName.toLowerCase() !== oldName.toLowerCase() &&
        currentPositions.some((p, i) => i !== oldIdx && p.toLowerCase() === newName.toLowerCase())
      ) {
        throw new BadRequestException(`Chức danh "${newName}" đã tồn tại!`);
      }

      const nextPositions = [...currentPositions];
      nextPositions.splice(oldIdx, 1);
      const targetIdx =
        dto.order && dto.order >= 1
          ? Math.min(dto.order - 1, nextPositions.length)
          : oldIdx;
      nextPositions.splice(targetIdx, 0, newName);

      const rawGroups = Array.isArray(existingDoc.value.position_groups)
        ? existingDoc.value.position_groups
        : [];
      const nextGroups = rawGroups.map((g: any) => ({
        ...g,
        items: (Array.isArray(g.items) ? g.items : []).map((it: any) =>
          it.positionId === oldName || it.positionName === oldName
            ? { ...it, positionId: newName, positionName: newName }
            : it,
        ),
      }));

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            'value.positions': nextPositions,
            'value.position_groups': nextGroups,
            updatedAt: new Date(),
          },
        },
      );

      if (newName !== oldName) {
        await this.syncUserPositionRename(db, oldName, newName);
      }

      return { success: true };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Lỗi cập nhật chức danh');
    }
  }

  async deletePosition(id: string) {
    try {
      const { db } = await connectToDatabase();
      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      if (!existingDoc?.value) throw new NotFoundException('Không tìm thấy dữ liệu cấu hình');

      const decodeId = decodeURIComponent(id);
      const currentPositions: string[] = Array.isArray(existingDoc.value.positions)
        ? existingDoc.value.positions.map((p: any) => (typeof p === 'string' ? p : String(p.name || '')))
        : [];

      let targetName = currentPositions.find((p) => p === decodeId);
      if (!targetName && decodeId.startsWith('pos_')) {
        const parts = decodeId.split('_');
        const idxFromPrefix = parseInt(parts[1], 10);
        if (!isNaN(idxFromPrefix)) {
          targetName = currentPositions[idxFromPrefix];
        }
      }
      if (!targetName) throw new NotFoundException('Không tìm thấy chức danh để xóa');

      const nextPositions = currentPositions.filter((p) => p !== targetName);
      const rawGroups = Array.isArray(existingDoc.value.position_groups)
        ? existingDoc.value.position_groups
        : [];
      const nextGroups = rawGroups.map((g: any) => ({
        ...g,
        items: (Array.isArray(g.items) ? g.items : []).filter(
          (it: any) => it.positionId !== targetName && it.positionName !== targetName,
        ),
      }));

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            'value.positions': nextPositions,
            'value.position_groups': nextGroups,
            updatedAt: new Date(),
          },
        },
      );

      await this.syncUserPositionRemove(db, targetName);

      return { success: true };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Lỗi xóa chức danh');
    }
  }

  async createPositionGroup(dto: CreatePositionGroupDto) {
    try {
      const { db } = await connectToDatabase();
      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      const cleanName = dto.name.trim();

      const groups = Array.isArray(existingDoc?.value?.position_groups)
        ? [...existingDoc.value.position_groups]
        : [];

      if (groups.some((g: any) => String(g.name).trim().toLowerCase() === cleanName.toLowerCase())) {
        throw new BadRequestException(`Nhóm chức danh "${cleanName}" đã tồn tại!`);
      }

      const uniqueItems = new Map<string, number>();
      (dto.items || []).forEach((it) => {
        if (it.positionId) {
          uniqueItems.set(String(it.positionId), Number(it.order || 1));
        }
      });

      const newGroup = {
        id: new ObjectId().toString(),
        name: cleanName,
        order: Number(dto.order || groups.length + 1),
        items: Array.from(uniqueItems.entries())
          .map(([positionName, order]) => ({
            positionId: positionName,
            positionName,
            order,
          }))
          .sort((a, b) => a.order - b.order),
      };

      groups.push(newGroup);

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            'value.position_groups': groups,
            updatedAt: new Date(),
          },
        },
        { upsert: true },
      );

      return newGroup;
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Lỗi tạo nhóm chức danh');
    }
  }

  async updatePositionGroup(id: string, dto: UpdatePositionGroupDto) {
    try {
      const { db } = await connectToDatabase();
      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      if (!existingDoc?.value) throw new NotFoundException('Không tìm thấy dữ liệu cấu hình');

      const groups = Array.isArray(existingDoc.value.position_groups)
        ? [...existingDoc.value.position_groups]
        : [];
      const idx = groups.findIndex((g: any) => String(g.id) === id);
      if (idx === -1) throw new NotFoundException('Không tìm thấy nhóm chức danh');

      const oldGroup = groups[idx];
      const newName = dto.name !== undefined ? dto.name.trim() : oldGroup.name;

      if (
        newName.toLowerCase() !== String(oldGroup.name).toLowerCase() &&
        groups.some(
          (g: any, i: number) =>
            i !== idx && String(g.name).trim().toLowerCase() === newName.toLowerCase(),
        )
      ) {
        throw new BadRequestException(`Nhóm chức danh "${newName}" đã tồn tại!`);
      }

      let nextItems = oldGroup.items || [];
      if (dto.items !== undefined) {
        const uniqueItems = new Map<string, number>();
        dto.items.forEach((it) => {
          if (it.positionId) {
            uniqueItems.set(String(it.positionId), Number(it.order || 1));
          }
        });
        nextItems = Array.from(uniqueItems.entries())
          .map(([positionName, order]) => ({
            positionId: positionName,
            positionName,
            order,
          }))
          .sort((a, b) => a.order - b.order);
      }

      groups[idx] = {
        ...oldGroup,
        name: newName,
        order: dto.order !== undefined ? Number(dto.order) : oldGroup.order,
        items: nextItems,
      };

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            'value.position_groups': groups,
            updatedAt: new Date(),
          },
        },
      );

      return groups[idx];
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Lỗi cập nhật nhóm chức danh');
    }
  }

  async deletePositionGroup(id: string) {
    try {
      const { db } = await connectToDatabase();
      const existingDoc = await db.collection(this.collectionName).findOne({ key: this.configKey });
      if (!existingDoc?.value) throw new NotFoundException('Không tìm thấy dữ liệu cấu hình');

      const groups = (Array.isArray(existingDoc.value.position_groups)
        ? existingDoc.value.position_groups
        : []
      ).filter((g: any) => String(g.id) !== id);

      await db.collection(this.collectionName).updateOne(
        { key: this.configKey },
        {
          $set: {
            'value.position_groups': groups,
            updatedAt: new Date(),
          },
        },
      );

      return { success: true };
    } catch (error) {
      throw new InternalServerErrorException('Lỗi xóa nhóm chức danh');
    }
  }
}
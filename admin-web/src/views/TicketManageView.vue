<template>
  <div>
    <h2 style="margin-top:0;color:#1e3a5f;">集体返校预约审批</h2>
    <el-table :data="bookings" border style="margin-bottom:24px;">
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="user_name" label="申请人" width="110" />
      <el-table-column prop="group_name" label="班级/集体" />
      <el-table-column prop="visit_date" label="返校日期" width="120" />
      <el-table-column prop="visitor_count" label="人数" width="80" />
      <el-table-column prop="status" label="状态" width="110" />
      <el-table-column label="操作" width="160">
        <template #default="{ row }">
          <el-button v-if="row.status === 'PENDING'" size="small" type="success" @click="reviewBooking(row.id, 'APPROVED')">批准</el-button>
          <el-button v-if="row.status === 'PENDING'" size="small" type="danger" @click="reviewBooking(row.id, 'REJECTED')">驳回</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import client from '../api/client';

const bookings = ref<any[]>([]);

async function load() {
  const res: any = await client.get('/admin/tickets');
  bookings.value = res.campus_return_bookings || [];
}

async function reviewBooking(id: number, decision: string) {
  await client.post(`/admin/campus-return/${id}/review`, { decision });
  ElMessage.success('操作成功');
  load();
}

onMounted(load);
</script>

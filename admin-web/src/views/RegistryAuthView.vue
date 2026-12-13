<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 style="margin:0;color:#1e3a5f;">学籍认证人工审批队列</h2>
      <el-button type="primary" @click="importDemo">导入示例学籍批次</el-button>
    </div>
    <el-table :data="list" border style="width:100%;">
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="real_name" label="姓名" width="110" />
      <el-table-column prop="graduation_year" label="届数" width="90" />
      <el-table-column prop="college" label="学院" />
      <el-table-column prop="major" label="专业" />
      <el-table-column prop="match_mode" label="模式" width="100" />
      <el-table-column prop="status" label="状态" width="110" />
      <el-table-column label="操作" width="180">
        <template #default="{ row }">
          <el-button v-if="row.status === 'PENDING'" size="small" type="success" @click="review(row.id, 'APPROVED')">通过</el-button>
          <el-button v-if="row.status === 'PENDING'" size="small" type="danger" @click="review(row.id, 'REJECTED')">驳回</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import client from '../api/client';

const list = ref<any[]>([]);

async function load() {
  list.value = (await client.get('/admin/auth-applications')) as any;
}

async function review(id: number, decision: string) {
  await client.post(`/admin/auth-applications/${id}/review`, { decision });
  ElMessage.success('审批状态已更新');
  load();
}

async function importDemo() {
  await client.post('/admin/registry/import', {
    records: [
      { student_no: `2020${Date.now().toString().slice(-5)}`, real_name: '测试校友', graduation_year: 2024, college: '信息工程学院', major: '数据科学' }
    ]
  });
  ElMessage.success('学籍数据已批量导入');
}

onMounted(load);
</script>

<template>
  <div>
    <h2 style="margin-top:0;color:#1e3a5f;">运营数据总览</h2>
    <el-row :gutter="16">
      <el-col :span="6"><el-card><div class="k">已认证校友</div><div class="v">{{ stats.certified_alumni_count }}</div></el-card></el-col>
      <el-col :span="6"><el-card><div class="k">待审认证工单</div><div class="v">{{ stats.pending_auth_count }}</div></el-card></el-col>
      <el-col :span="6"><el-card><div class="k">活跃校友组织</div><div class="v">{{ stats.active_org_count }}</div></el-card></el-col>
      <el-col :span="6"><el-card><div class="k">累计筹款总额</div><div class="v">¥{{ stats.total_donations }}</div></el-card></el-col>
    </el-row>
    <el-row :gutter="16" style="margin-top: 16px;">
      <el-col :span="8"><el-card><div class="k">商城累计订单</div><div class="v">{{ stats.mall_order_count }}</div></el-card></el-col>
      <el-col :span="8"><el-card><div class="k">商城成交额 (GMV)</div><div class="v">¥{{ stats.mall_gmv }}</div></el-card></el-col>
      <el-col :span="8"><el-card><div class="k">待审核售后退款</div><div class="v">{{ stats.pending_refund_count }}</div></el-card></el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive } from 'vue';
import client from '../api/client';

const stats = reactive<any>({
  certified_alumni_count: 0,
  pending_auth_count: 0,
  active_org_count: 0,
  total_donations: 0,
  mall_order_count: 0,
  mall_gmv: 0,
  pending_refund_count: 0
});

onMounted(async () => {
  const data: any = await client.get('/admin/dashboard');
  Object.assign(stats, data);
});
</script>

<style scoped>
.k { font-size: 13px; color: #64748b; margin-bottom: 8px; }
.v { font-size: 28px; font-weight: 700; color: #1e3a5f; }
</style>

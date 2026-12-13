<template>
  <div>
    <h2 style="margin-top:0;color:#1e3a5f;">校友文创商城管理（独立商业主体）</h2>
    <el-tabs v-model="activeTab">
      <!-- Tab 1: 商品与 SKU 库存 -->
      <el-tab-pane label="商品与SKU库存管理" name="products">
        <el-card style="margin-bottom: 16px;">
          <template #header>上架新文创商品</template>
          <el-form :inline="true" :model="newProduct">
            <el-form-item label="商品名称">
              <el-input v-model="newProduct.title" placeholder="如：星辰纪念保温杯" />
            </el-form-item>
            <el-form-item label="规格名称">
              <el-input v-model="newProduct.spec_name" placeholder="如：星辰蓝 500ml" />
            </el-form-item>
            <el-form-item label="公开价">
              <el-input-number v-model="newProduct.public_price" :min="1" />
            </el-form-item>
            <el-form-item label="校友价">
              <el-input-number v-model="newProduct.alumni_price" :min="1" />
            </el-form-item>
            <el-form-item label="初始库存">
              <el-input-number v-model="newProduct.stock" :min="0" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="createProduct">上架商品</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-table :data="products" border stripe>
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column prop="title" label="商品标题" min-width="200" />
          <el-table-column prop="status" label="状态" width="110" />
          <el-table-column label="SKU 规格与库存" min-width="360">
            <template #default="{ row }">
              <div v-for="sku in row.skus" :key="sku.id" style="display:flex;align-items:center;gap:10px;margin:4px 0;">
                <span>{{ sku.spec_name }}（公开 ¥{{ sku.public_price }} / 校友 ¥{{ sku.alumni_price }} / 已售 {{ sku.sales_count }}）</span>
                <el-tag size="small">库存 {{ sku.stock }}</el-tag>
                <el-button size="small" link type="primary" @click="adjustStock(sku)">改库存</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <!-- Tab 2: 订单发货录入 -->
      <el-tab-pane label="订单与发货管理" name="orders">
        <el-table :data="orders" border stripe>
          <el-table-column prop="order_no" label="订单号" width="190" />
          <el-table-column prop="merchant_channel" label="商户通道" width="160" />
          <el-table-column prop="receiver_name" label="收件人" width="100" />
          <el-table-column prop="pay_amount" label="实付(¥)" width="100" />
          <el-table-column prop="status" label="状态" width="140" />
          <el-table-column label="物流信息" min-width="180">
            <template #default="{ row }">
              <span v-if="row.tracking_no">{{ row.carrier }} · {{ row.tracking_no }}</span>
              <span v-else style="color:#94a3b8;">未发货</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="220">
            <template #default="{ row }">
              <el-button v-if="row.status === 'PAID'" type="primary" size="small" @click="shipOrder(row)">录入发货</el-button>
              <template v-if="row.status === 'REFUND_REQUESTED'">
                <el-button type="success" size="small" @click="reviewRefund(row, 'APPROVE')">同意退款</el-button>
                <el-button type="danger" size="small" @click="reviewRefund(row, 'REJECT')">驳回</el-button>
              </template>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import client from '../api/client';

const activeTab = ref('products');
const products = ref<any[]>([]);
const orders = ref<any[]>([]);

const newProduct = reactive({
  title: '',
  spec_name: '标准礼盒装',
  public_price: 129,
  alumni_price: 99,
  stock: 50
});

async function loadData() {
  products.value = (await client.get('/admin/mall/products')) as any;
  orders.value = (await client.get('/admin/mall/orders')) as any;
}

async function createProduct() {
  if (!newProduct.title) return ElMessage.warning('请填写商品名称');
  await client.post('/admin/mall/products', {
    category_id: 1,
    title: newProduct.title,
    subtitle: '星辰校友会官方文创',
    skus: [{
      spec_name: newProduct.spec_name,
      public_price: newProduct.public_price,
      alumni_price: newProduct.alumni_price,
      stock: newProduct.stock
    }]
  });
  ElMessage.success('商品上架成功');
  newProduct.title = '';
  await loadData();
}

async function adjustStock(sku: any) {
  const { value } = await ElMessageBox.prompt(`调整「${sku.spec_name}」库存`, '库存维护', {
    inputValue: String(sku.stock),
    inputPattern: /^\d+$/,
    inputErrorMessage: '请输入非负整数'
  });
  await client.patch(`/admin/mall/skus/${sku.id}/stock`, { stock: Number(value) });
  ElMessage.success('库存已更新');
  await loadData();
}

async function shipOrder(row: any) {
  const { value } = await ElMessageBox.prompt(`请输入订单 ${row.order_no} 的快递单号`, '发货录入', {
    inputValue: `SF${Date.now()}`
  });
  await client.post(`/admin/mall/orders/${row.order_no}/ship`, {
    carrier: '顺丰速运',
    tracking_no: value
  });
  ElMessage.success('发货成功并同步微信发货管理');
  await loadData();
}

async function reviewRefund(row: any, decision: 'APPROVE' | 'REJECT') {
  await client.post(`/admin/mall/orders/${row.order_no}/refund-review`, { decision });
  ElMessage.success(decision === 'APPROVE' ? '已同意退款并自动回滚库存' : '已驳回退款申请');
  await loadData();
}

onMounted(loadData);
</script>

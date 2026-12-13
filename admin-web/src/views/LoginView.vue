<template>
  <div style="display:flex;justify-content:center;align-items:center;min-height:100vh;background:#1e3a5f;">
    <el-card style="width: 380px;">
      <h2 style="margin-top:0;color:#1e3a5f;text-align:center;">高校校友会管理后台</h2>
      <el-form :model="form" label-position="top">
        <el-form-item label="管理员账号">
          <el-input v-model="form.username" placeholder="admin" />
        </el-form-item>
        <el-form-item label="登录密码">
          <el-input v-model="form.password" type="password" show-password placeholder="Admin@2026" />
        </el-form-item>
        <el-button type="primary" style="width:100%;" :loading="loading" @click="onLogin">登录系统</el-button>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import client from '../api/client';

const router = useRouter();
const loading = ref(false);
const form = reactive({ username: 'admin', password: '' });

async function onLogin() {
  loading.value = true;
  try {
    const res: any = await client.post('/admin/login', form);
    localStorage.setItem('admin_token', res.token);
    ElMessage.success('登录成功');
    router.push('/dashboard');
  } catch (e: any) {
    ElMessage.error(e.message || '登录失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <el-container style="min-height: 100vh;">
    <el-aside width="220px" style="background: #1e3a5f; color: #fff;">
      <div style="padding: 20px; font-weight: 700; font-size: 16px; border-bottom: 1px solid rgba(255,255,255,0.12);">
        校友会运营管理后台
      </div>
      <el-menu
        :default-active="$route.path"
        router
        background-color="#1e3a5f"
        text-color="#cbd5e1"
        active-text-color="#38bdf8"
        style="border-right: none;"
      >
        <el-menu-item index="/dashboard">数据总览</el-menu-item>
        <el-menu-item index="/registry-auth">学籍库与认证审批</el-menu-item>
        <el-menu-item index="/cms">资讯与内容发布</el-menu-item>
        <el-menu-item index="/tickets">返校预约与工单</el-menu-item>
        <el-menu-item index="/mall">文创商城管理</el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header style="background: #fff; display: flex; justify-content: flex-end; align-items: center; border-bottom: 1px solid #e2e8f0;">
        <el-button type="primary" link @click="logout">退出登录</el-button>
      </el-header>
      <el-main>
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
const router = useRouter();
function logout() {
  localStorage.removeItem('admin_token');
  router.push('/login');
}
</script>

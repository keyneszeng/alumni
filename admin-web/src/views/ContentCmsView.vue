<template>
  <el-card>
    <h2 style="margin-top:0;color:#1e3a5f;">发布母校新闻 / 校友会公告</h2>
    <el-form :model="form" label-width="90px" style="max-width:640px;">
      <el-form-item label="资讯标题"><el-input v-model="form.title" /></el-form-item>
      <el-form-item label="所属分类">
        <el-select v-model="form.category" style="width:100%;">
          <el-option label="母校新闻" value="SCHOOL_NEWS" />
          <el-option label="通知公告" value="NOTICE" />
          <el-option label="校友会动态" value="ALUMNI_NEWS" />
          <el-option label="校友风采" value="SPOTLIGHT" />
        </el-select>
      </el-form-item>
      <el-form-item label="正文内容"><el-input v-model="form.content" type="textarea" :rows="5" /></el-form-item>
      <el-form-item><el-button type="primary" @click="publish">立即发布</el-button></el-form-item>
    </el-form>
  </el-card>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import { ElMessage } from 'element-plus';
import client from '../api/client';

const form = reactive({ title: '', category: 'SCHOOL_NEWS', content: '' });

async function publish() {
  await client.post('/admin/news', form);
  ElMessage.success('资讯发布成功');
  form.title = '';
  form.content = '';
}
</script>

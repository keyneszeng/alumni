const { request } = require('../../utils/request');
Page({ data: { list: [] }, onShow() { request('/spotlights').then((list) => this.setData({ list })); } });

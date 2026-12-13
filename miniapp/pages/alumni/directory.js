const { request } = require('../../utils/request');

Page({
  data: { advanced: false, q: { name: '', graduation_year: '', college: '', major: '' }, results: [] },
  toggleAdv() { this.setData({ advanced: !this.data.advanced }); },
  onInput(e) { this.setData({ [`q.${e.currentTarget.dataset.k}`]: e.detail.value }); },
  onSearch() {
    const { name, graduation_year, college, major } = this.data.q;
    request(`/alumni/directory?name=${encodeURIComponent(name)}&graduation_year=${graduation_year}&college=${encodeURIComponent(college)}&major=${encodeURIComponent(major)}`)
      .then((results) => this.setData({ results }));
  }
});

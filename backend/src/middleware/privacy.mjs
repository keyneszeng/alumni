export function maskPhone(phone) {
  if (!phone) return '';
  return phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2');
}

export function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [name, domain] = email.split('@');
  const visible = name.slice(0, Math.min(2, name.length));
  return `${visible}***@${domain}`;
}

/**
 * 依据目标校友的字段级隐私配置对输出对象进行动态脱敏
 */
export function sanitizeAlumniProfile(targetUser, privacy, viewerUser) {
  const isSelf = viewerUser && viewerUser.id === targetUser.id;
  const isAdmin = viewerUser && viewerUser.role === 'SUPER_ADMIN';
  if (isSelf || isAdmin) {
    return {
      id: targetUser.id,
      real_name: targetUser.real_name,
      avatar_url: targetUser.avatar_url,
      id_photo_url: targetUser.id_photo_url,
      gender: targetUser.gender,
      birthday: targetUser.birthday,
      nationality: targetUser.nationality,
      hometown: targetUser.hometown,
      ethnicity: targetUser.ethnicity,
      political_status: targetUser.political_status,
      phone: targetUser.phone,
      email: targetUser.email,
      company: targetUser.company,
      job_title: targetUser.job_title,
      industry: targetUser.industry,
      interests: targetUser.interests,
      address: targetUser.address,
      city: targetUser.city,
      graduation_year: targetUser.graduation_year,
      college: targetUser.college,
      major: targetUser.major,
      class_name: targetUser.class_name,
      alumni_card_no: targetUser.alumni_card_no,
      auth_status: targetUser.auth_status,
      profile_completeness: targetUser.profile_completeness
    };
  }

  const p = privacy || {
    show_phone: false,
    show_email: false,
    show_company: true,
    show_hometown: true,
    show_birthday: true,
    allow_nearby: true,
    allow_directory_search: true
  };

  return {
    id: targetUser.id,
    real_name: targetUser.real_name,
    avatar_url: targetUser.avatar_url,
    gender: targetUser.gender,
    graduation_year: targetUser.graduation_year,
    college: targetUser.college,
    major: targetUser.major,
    class_name: targetUser.class_name,
    industry: targetUser.industry,
    city: targetUser.city,
    interests: targetUser.interests,
    phone: p.show_phone ? targetUser.phone : maskPhone(targetUser.phone),
    email: p.show_email ? targetUser.email : maskEmail(targetUser.email),
    company: p.show_company ? targetUser.company : '已隐藏',
    job_title: p.show_company ? targetUser.job_title : '',
    hometown: p.show_hometown ? targetUser.hometown : '已隐藏',
    auth_status: targetUser.auth_status
  };
}

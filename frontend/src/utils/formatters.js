export const formatComplaintId = (complaint) => {
  if (!complaint) return '';
  const rawId = String(complaint.id || complaint._id || '');
  if (!rawId) return '';

  const name = complaint.userName || complaint.userEmail || 'USER';
  const namePart =
    name.split(' ')[0].split('@')[0].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'USER';
  const idPart = rawId.slice(-4).toUpperCase();

  return `${namePart}-${idPart}`;
};

export const matchesComplaintSearch = (complaint, query, { includeEmail = false } = {}) => {
  const cleanQuery = String(query || '')
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .trim();

  if (!cleanQuery) return true;
  if (!complaint) return false;

  const rawId = String(complaint.id || complaint._id || '').toLowerCase();
  const formattedId = formatComplaintId(complaint).toLowerCase();
  const last6 = rawId.slice(-6);
  const problemType = String(complaint.problemType || '').toLowerCase();
  const description = String(complaint.description || '').toLowerCase();
  const department = String(complaint.department || '').toLowerCase();
  const address = String(complaint.locationAddress || complaint.location?.address || '').toLowerCase();
  const userName = String(complaint.userName || '').toLowerCase();
  const assignedWorkerName = String(complaint.assignedWorkerName || '').toLowerCase();
  const userEmail = includeEmail ? String(complaint.userEmail || '').toLowerCase() : '';

  return (
    rawId.includes(cleanQuery) ||
    formattedId.includes(cleanQuery) ||
    (last6 && last6.includes(cleanQuery)) ||
    problemType.includes(cleanQuery) ||
    description.includes(cleanQuery) ||
    department.includes(cleanQuery) ||
    address.includes(cleanQuery) ||
    userName.includes(cleanQuery) ||
    assignedWorkerName.includes(cleanQuery) ||
    (includeEmail && userEmail.includes(cleanQuery))
  );
};

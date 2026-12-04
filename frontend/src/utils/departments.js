const departmentMap = {
  pothole: 'Road & Infrastructure Department',
  road: 'Road & Infrastructure Department',
  crack: 'Road & Infrastructure Department',
  garbage: 'Sanitation Department',
  waste: 'Sanitation Department',
  trash: 'Sanitation Department',
  litter: 'Sanitation Department',
  streetlight: 'Electricity Department',
  light: 'Electricity Department',
  electrical: 'Electricity Department',
  drainage: 'Water & Sewage Department',
  sewage: 'Water & Sewage Department',
  flood: 'Water & Sewage Department',
  water: 'Water & Sewage Department',
  tree: 'Parks & Environment Department',
  park: 'Parks & Environment Department',
  noise: 'Pollution Control Department',
  pollution: 'Pollution Control Department',
  traffic: 'Traffic & Transport Department',
  signal: 'Traffic & Transport Department',
};

/**
 * Suggest a department based on problem type string.
 * Matches keywords within the problemType.
 */
export const getDepartment = (problemType) => {
  if (!problemType) return 'General Municipal Department';
  const lower = problemType.toLowerCase();
  for (const [keyword, dept] of Object.entries(departmentMap)) {
    if (lower.includes(keyword)) {
      return dept;
    }
  }
  return 'General Municipal Department';
};

export const DEPT_META = {
  'Road & Infrastructure Department': { icon: '🛣️', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  'Sanitation Department': { icon: '🗑️', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'Electricity Department': { icon: '⚡', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'Water & Sewage Department': { icon: '💧', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' },
  'Parks & Environment Department': { icon: '🌳', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
  'Pollution Control Department': { icon: '🌫️', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  'Traffic & Transport Department': { icon: '🚦', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  'General Municipal Department': { icon: '🏛️', bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' },
};

export const getDepartmentMeta = (deptName) =>
  DEPT_META[deptName] || DEPT_META['General Municipal Department'];

export default departmentMap;

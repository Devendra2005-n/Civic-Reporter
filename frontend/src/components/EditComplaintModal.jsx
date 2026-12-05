import { useState, useEffect, useRef, useId } from 'react';
import {
  Edit,
  X,
  Loader2,
  Shield,
  MapPin,
  FileText,
  Globe,
  RefreshCw,
  Building2,
  Sparkles,
  AlertCircle,
  User,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { detectAuthority, translateLetter } from '../services/api';
import { getDepartment } from '../utils/departments';
import {
  LANGUAGES,
  AUTHORITY_TYPES,
  SEVERITY_LEVELS,
  TIMELINE_OPTIONS,
  getTimelineForSeverity,
  resolveComplaintTimeline,
  syncLetterWithDetails,
} from '../utils/complaintConstants';

const normalizeSeverity = (value) => {
  const v = String(value || '').trim().toLowerCase();
  if (v === 'high') return 'High';
  if (v === 'low') return 'Low';
  return 'Medium';
};

const buildInitialFormState = (complaint) => {
  const sev = normalizeSeverity(complaint?.severity);
  const resolvedTimeline = resolveComplaintTimeline({ ...complaint, severity: sev });
  return {
    problemType: complaint?.problemType || '',
    severity: sev,
    timelineDurationHours: resolvedTimeline.hours,
    timelineLabel: resolvedTimeline.label,
    department: complaint?.department || getDepartment(complaint?.problemType || ''),
    description: complaint?.description || '',
    authorityType: complaint?.authorityType || 'municipal_corporation',
    authorityBody: complaint?.authorityBody || '',
    userName: complaint?.userName || '',
    locationAddress: complaint?.locationAddress || complaint?.location?.address || '',
    lat: complaint?.location?.lat != null ? String(complaint.location.lat) : '',
    lng: complaint?.location?.lng != null ? String(complaint.location.lng) : '',
    area: complaint?.area || '',
    city: complaint?.city || '',
    district: complaint?.district || '',
    state: complaint?.state || '',
    formalLetter: complaint?.formalLetter || '',
    translatedLanguage: complaint?.translatedLanguage || 'en',
    translatedLetter: complaint?.translatedLetter || '',
  };
};

const EditComplaintModal = ({ complaint, isSubmitting = false, onClose, onSave }) => {
  const dialogRef = useRef(null);
  const titleId = useId();
  const baseId = useId();

  const [formData, setFormData] = useState(() => buildInitialFormState(complaint));
  const [errors, setErrors] = useState({});
  const [detectingAuthority, setDetectingAuthority] = useState(false);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    if (complaint) {
      setFormData(buildInitialFormState(complaint));
      setErrors({});
    }
  }, [complaint]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (complaint) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [complaint]);

  const handleClose = () => {
    if (isSubmitting) return;
    onClose?.();
  };

  const handleBackdropClick = (e) => {
    if (e.target === dialogRef.current && !isSubmitting) {
      onClose?.();
    }
  };

  const handleCancelEvent = (e) => {
    if (isSubmitting) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    onClose?.();
  };

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleAuthorityTypeChange = (newType) => {
    const selected = AUTHORITY_TYPES.find((a) => a.value === newType);
    setFormData((prev) => {
      let nextBody = prev.authorityBody;
      const place = prev.city || prev.area || prev.district || '';
      if (!nextBody.trim() && selected && place) {
        nextBody = `${selected.label} ${place}`;
      } else if (selected) {
        for (const item of AUTHORITY_TYPES) {
          if (nextBody.startsWith(item.label)) {
            nextBody = `${selected.label}${nextBody.slice(item.label.length)}`;
            break;
          }
        }
      }
      return {
        ...prev,
        authorityType: newType,
        authorityBody: nextBody,
      };
    });
  };

  const handleSuggestDepartment = () => {
    const suggested = getDepartment(formData.problemType);
    updateField('department', suggested);
    toast.success(`Suggested: ${suggested}`);
  };

  const handleDetectFromCoords = async () => {
    const latNum = Number(formData.lat);
    const lngNum = Number(formData.lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || formData.lat === '' || formData.lng === '') {
      toast.error('Please enter valid numeric Latitude and Longitude first.');
      return;
    }

    setDetectingAuthority(true);
    try {
      const res = await detectAuthority(latNum, lngNum);
      const data = res.data || {};
      const addr = data.address || {};
      setFormData((prev) => ({
        ...prev,
        authorityType: data.authorityType || prev.authorityType,
        authorityBody: data.authorityBody || prev.authorityBody,
        locationAddress: data.displayAddress && data.displayAddress !== 'Unknown Location' ? data.displayAddress : prev.locationAddress,
        area: addr.village || addr.suburb || prev.area,
        city: addr.city || addr.town || prev.city,
        district: addr.district || prev.district,
        state: addr.state || prev.state,
      }));
      toast.success('Authority and address updated from coordinates.');
    } catch (err) {
      console.error('Authority detection failed:', err);
      toast.error('Could not detect authority from these coordinates.');
    } finally {
      setDetectingAuthority(false);
    }
  };

  const handleSyncLetter = () => {
    const synced = syncLetterWithDetails(formData.formalLetter, formData);
    updateField('formalLetter', synced);
    toast.success('Formal letter updated with your complaint details.');
  };

  const runTranslation = async (langCode, sourceText) => {
    if (langCode === 'en') {
      setFormData((prev) => ({
        ...prev,
        translatedLanguage: 'en',
        translatedLetter: '',
      }));
      return;
    }

    const textToTranslate = (sourceText ?? formData.formalLetter).trim();
    if (!textToTranslate) {
      toast.error('Enter the formal complaint letter before translating.');
      return;
    }

    setTranslating(true);
    try {
      const res = await translateLetter(textToTranslate, langCode);
      setFormData((prev) => ({
        ...prev,
        translatedLanguage: langCode,
        translatedLetter: res.data?.translatedText || '',
      }));
      const langName = LANGUAGES.find((l) => l.code === langCode)?.name || langCode;
      toast.success(`Translated letter to ${langName}.`);
    } catch (err) {
      console.error('Translation failed:', err);
      toast.error('Translation failed. You can still edit the text manually.');
    } finally {
      setTranslating(false);
    }
  };

  const handleLanguageChange = (langCode) => {
    updateField('translatedLanguage', langCode);
    runTranslation(langCode, formData.formalLetter);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const nextErrors = {};
    if (!formData.problemType.trim()) {
      nextErrors.problemType = 'Issue title / defect type is required.';
    }
    if (!formData.description.trim()) {
      nextErrors.description = 'Description is required.';
    }

    const hasLat = formData.lat.trim() !== '';
    const hasLng = formData.lng.trim() !== '';
    if ((hasLat && !Number.isFinite(Number(formData.lat))) || (hasLng && !Number.isFinite(Number(formData.lng)))) {
      nextErrors.coordinates = 'Latitude and longitude must be valid numbers.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error('Please fix the highlighted required fields.');
      return;
    }

    const payload = {
      problemType: formData.problemType.trim(),
      severity: formData.severity,
      timelineDurationHours: Number(formData.timelineDurationHours) || getTimelineForSeverity(formData.severity).hours,
      timelineLabel: formData.timelineLabel || getTimelineForSeverity(formData.severity).label,
      department: formData.department.trim() || 'General Municipal Department',
      description: formData.description.trim(),
      authorityType: formData.authorityType,
      authorityBody: formData.authorityBody.trim(),
      userName: formData.userName.trim(),
      locationAddress: formData.locationAddress.trim(),
      location: {
        address: formData.locationAddress.trim(),
        ...(hasLat ? { lat: Number(formData.lat) } : {}),
        ...(hasLng ? { lng: Number(formData.lng) } : {}),
      },
      area: formData.area.trim(),
      city: formData.city.trim(),
      district: formData.district.trim(),
      state: formData.state.trim(),
      formalLetter: formData.formalLetter,
      translatedLanguage: formData.translatedLanguage !== 'en' ? formData.translatedLanguage : '',
      translatedLetter: formData.translatedLetter,
    };

    await onSave?.(payload);
  };

  if (!complaint) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  const complaintShortId = String(complaint.id || complaint._id || '').slice(-6).toUpperCase();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      onCancel={handleCancelEvent}
      onClick={handleBackdropClick}
      className="m-auto p-0 bg-transparent backdrop:bg-black/50 backdrop:backdrop-blur-xs max-w-3xl w-[calc(100%-1.5rem)] max-h-[90vh] rounded-2xl shadow-2xl open:flex open:flex-col"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col flex-1 min-h-0 bg-white rounded-2xl border border-[#E5E7EB] text-left text-[#0F172A] overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E5E7EB] bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center shrink-0">
              <Edit className="w-4 h-4 text-[#0284C7]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id={titleId} className="text-base sm:text-lg font-bold text-[#0F172A] truncate">
                  Edit Complaint &amp; Letter Details
                </h2>
                {complaintShortId && (
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD]">
                    #{complaintShortId}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B7280] truncate">
                Update any classification, location, authority, or generated letter information.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close edit complaint dialog"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#0F172A] hover:bg-[#F3F4F6] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Validation Error Summary */}
          {Object.keys(errors).length > 0 && (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Please review the required fields:</p>
                <ul className="list-disc list-inside mt-1 space-y-0.5">
                  {Object.values(errors).map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Evidence Preview Strip */}
          {complaint.imageUrl && (
            <div className="flex items-center gap-3.5 p-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
              <img
                src={complaint.imageUrl}
                alt={formData.problemType || 'Complaint evidence'}
                className="w-16 h-16 rounded-lg object-cover border border-[#E5E7EB] shrink-0"
              />
              <div className="min-w-0 flex-1 text-xs">
                <p className="font-semibold text-[#0F172A] truncate">
                  Uploaded Evidence Photo
                </p>
                <p className="text-[#6B7280] mt-0.5">
                  Status: <span className="font-semibold text-[#334155]">{complaint.status || 'Submitted'}</span>
                  {complaint.createdAt && (
                    <> · Filed on {new Date(complaint.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</>
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Section 1: Issue Classification & Priority */}
          <fieldset className="space-y-4 border border-[#E5E7EB] rounded-xl p-4 bg-[#FCFCFD]">
            <legend className="px-2 text-xs font-bold text-[#0284C7] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Issue Classification &amp; Description</span>
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor={`${baseId}-problemType`}
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Issue Title / Defect Type <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id={`${baseId}-problemType`}
                  name="problemType"
                  type="text"
                  required
                  value={formData.problemType}
                  onChange={(e) => updateField('problemType', e.target.value)}
                  aria-invalid={Boolean(errors.problemType)}
                  aria-describedby={errors.problemType ? `${baseId}-problemType-err` : undefined}
                  placeholder="e.g. Deep Pothole on Main Road"
                  className={`w-full bg-white border rounded-xl px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-1 ${
                    errors.problemType
                      ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]'
                      : 'border-[#D1D5DB] focus:border-[#0284C7] focus:ring-[#0284C7]'
                  }`}
                />
                {errors.problemType && (
                  <p id={`${baseId}-problemType-err`} className="mt-1 text-xs text-[#DC2626] flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{errors.problemType}</span>
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`${baseId}-department`}
                    className="block text-xs font-semibold text-[#334155] flex items-center gap-1"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>Suggested Department</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestDepartment}
                    className="text-[11px] font-semibold text-[#0284C7] hover:text-[#0369A1] cursor-pointer"
                  >
                    Auto-suggest
                  </button>
                </div>
                <input
                  id={`${baseId}-department`}
                  name="department"
                  type="text"
                  value={formData.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  placeholder="e.g. Road & Infrastructure Department"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
            </div>

            {/* Severity Radio Group */}
            <div role="group" aria-labelledby={`${baseId}-severity-label`}>
              <span id={`${baseId}-severity-label`} className="block text-xs font-semibold text-[#334155] mb-1.5">
                Severity Level
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SEVERITY_LEVELS.map(({ value, label, hint }) => {
                  const checked = formData.severity === value;
                  const radioId = `${baseId}-sev-${value}`;
                  return (
                    <label
                      key={value}
                      htmlFor={radioId}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                        checked
                          ? 'bg-[#F0F9FF] border-[#0284C7] text-[#0F172A] ring-1 ring-[#0284C7]'
                          : 'bg-white border-[#E5E7EB] text-[#4B5563] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <input
                        id={radioId}
                        type="radio"
                        name="severity"
                        value={value}
                        checked={checked}
                        onChange={() => {
                          const spec = getTimelineForSeverity(value);
                          setFormData((prev) => ({
                            ...prev,
                            severity: value,
                            timelineDurationHours: spec.hours,
                            timelineLabel: spec.label,
                          }));
                        }}
                        className="accent-[#0284C7] w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>
                        {label} <span className="font-normal text-[#6B7280]">({hint})</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Resolution Timeline Option */}
            <div className="p-3.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF]/60 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`${baseId}-timeline`}
                  className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Resolution Timeline (Auto by Severity)</span>
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#0284C7] border border-[#BAE6FD]">
                  {formData.severity} Severity
                </span>
              </div>
              <select
                id={`${baseId}-timeline`}
                value={formData.timelineDurationHours}
                onChange={(e) => {
                  const hrs = Number(e.target.value) || 72;
                  const match = TIMELINE_OPTIONS.find((opt) => opt.value === hrs);
                  setFormData((prev) => ({
                    ...prev,
                    timelineDurationHours: hrs,
                    timelineLabel: match ? match.label : `Within ${hrs} Hours`,
                  }));
                }}
                className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
              >
                {TIMELINE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`${baseId}-description`}
                className="block text-xs font-semibold text-[#334155] mb-1.5"
              >
                Description <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <textarea
                id={`${baseId}-description`}
                name="description"
                rows={3}
                required
                value={formData.description}
                onChange={(e) => updateField('description', e.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? `${baseId}-description-err` : undefined}
                placeholder="Detailed description of the issue..."
                className={`w-full bg-white border rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-1 resize-y ${
                  errors.description
                    ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]'
                    : 'border-[#D1D5DB] focus:border-[#0284C7] focus:ring-[#0284C7]'
                }`}
              />
              {errors.description && (
                <p id={`${baseId}-description-err`} className="mt-1 text-xs text-[#DC2626] flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{errors.description}</span>
                </p>
              )}
            </div>
          </fieldset>

          {/* Section 2: Authority & Location Details */}
          <fieldset className="space-y-4 border border-[#E5E7EB] rounded-xl p-4 bg-[#FCFCFD]">
            <legend className="px-2 text-xs font-bold text-[#0284C7] uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Authority, Reporter &amp; Location</span>
            </legend>

            {/* Authority Type Radio Group */}
            <div role="group" aria-labelledby={`${baseId}-authType-label`}>
              <span id={`${baseId}-authType-label`} className="block text-xs font-semibold text-[#334155] mb-1.5">
                Authority Type
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {AUTHORITY_TYPES.map(({ value, label, icon }) => {
                  const checked = formData.authorityType === value;
                  const radioId = `${baseId}-auth-${value}`;
                  return (
                    <label
                      key={value}
                      htmlFor={radioId}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                        checked
                          ? 'bg-[#0284C7] border-[#0284C7] text-white shadow-xs'
                          : 'bg-white border-[#E5E7EB] text-[#4B5563] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <input
                        id={radioId}
                        type="radio"
                        name="authorityType"
                        value={value}
                        checked={checked}
                        onChange={() => handleAuthorityTypeChange(value)}
                        className="sr-only"
                      />
                      <span aria-hidden="true">{icon}</span>
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor={`${baseId}-authorityBody`}
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Authority Body
                </label>
                <input
                  id={`${baseId}-authorityBody`}
                  name="authorityBody"
                  type="text"
                  value={formData.authorityBody}
                  onChange={(e) => updateField('authorityBody', e.target.value)}
                  placeholder="e.g. Municipal Corporation Pune"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>

              <div>
                <label
                  htmlFor={`${baseId}-userName`}
                  className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center gap-1"
                >
                  <User className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Reporter Name (on Letter &amp; Report)</span>
                </label>
                <input
                  id={`${baseId}-userName`}
                  name="userName"
                  type="text"
                  value={formData.userName}
                  onChange={(e) => updateField('userName', e.target.value)}
                  placeholder="Your full name"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`${baseId}-locationAddress`}
                className="block text-xs font-semibold text-[#334155] mb-1.5 flex items-center gap-1"
              >
                <MapPin className="w-3.5 h-3.5 text-[#EF4444]" />
                <span>Exact Location / Street Address</span>
              </label>
              <input
                id={`${baseId}-locationAddress`}
                name="locationAddress"
                type="text"
                value={formData.locationAddress}
                onChange={(e) => updateField('locationAddress', e.target.value)}
                placeholder="e.g. MG Road, Shivajinagar, Pune, Maharashtra"
                className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor={`${baseId}-area`} className="block text-xs font-semibold text-[#4B5563] mb-1">
                  Area / Ward
                </label>
                <input
                  id={`${baseId}-area`}
                  name="area"
                  type="text"
                  value={formData.area}
                  onChange={(e) => updateField('area', e.target.value)}
                  placeholder="Area"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-city`} className="block text-xs font-semibold text-[#4B5563] mb-1">
                  City / Town
                </label>
                <input
                  id={`${baseId}-city`}
                  name="city"
                  type="text"
                  value={formData.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  placeholder="City"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-district`} className="block text-xs font-semibold text-[#4B5563] mb-1">
                  District
                </label>
                <input
                  id={`${baseId}-district`}
                  name="district"
                  type="text"
                  value={formData.district}
                  onChange={(e) => updateField('district', e.target.value)}
                  placeholder="District"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-state`} className="block text-xs font-semibold text-[#4B5563] mb-1">
                  State
                </label>
                <input
                  id={`${baseId}-state`}
                  name="state"
                  type="text"
                  value={formData.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  placeholder="State"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label htmlFor={`${baseId}-lat`} className="block text-xs font-semibold text-[#4B5563] mb-1">
                  Latitude
                </label>
                <input
                  id={`${baseId}-lat`}
                  name="lat"
                  type="text"
                  inputMode="decimal"
                  value={formData.lat}
                  onChange={(e) => updateField('lat', e.target.value)}
                  placeholder="e.g. 18.5204"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] font-mono focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-lng`} className="block text-xs font-semibold text-[#4B5563] mb-1">
                  Longitude
                </label>
                <input
                  id={`${baseId}-lng`}
                  name="lng"
                  type="text"
                  inputMode="decimal"
                  value={formData.lng}
                  onChange={(e) => updateField('lng', e.target.value)}
                  placeholder="e.g. 73.8567"
                  className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3 py-1.5 text-xs text-[#0F172A] font-mono focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                />
              </div>
              <button
                type="button"
                onClick={handleDetectFromCoords}
                disabled={detectingAuthority}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0284C7] border border-[#BAE6FD] transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {detectingAuthority ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Detect Authority from Coords</span>
              </button>
            </div>
            {errors.coordinates && (
              <p className="text-xs text-[#DC2626] flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{errors.coordinates}</span>
              </p>
            )}
          </fieldset>

          {/* Section 3: Generated Formal Complaint Letter & Translation */}
          <fieldset className="space-y-4 border border-[#E5E7EB] rounded-xl p-4 bg-[#FCFCFD]">
            <legend className="px-2 text-xs font-bold text-[#0284C7] uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Formal Complaint Letter &amp; Translation</span>
            </legend>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor={`${baseId}-formalLetter`}
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Formal Complaint Letter (English Document)
                </label>
                <button
                  type="button"
                  onClick={handleSyncLetter}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0284C7] border border-[#BAE6FD] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sync Header &amp; Subject with Edited Info</span>
                </button>
              </div>
              <textarea
                id={`${baseId}-formalLetter`}
                name="formalLetter"
                rows={8}
                value={formData.formalLetter}
                onChange={(e) => updateField('formalLetter', e.target.value)}
                placeholder="Formal complaint petition letter..."
                className="w-full bg-white border border-[#D1D5DB] border-l-4 border-l-[#0284C7] rounded-xl px-4 py-3 text-xs sm:text-sm font-serif leading-relaxed text-[#1E293B] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] resize-y"
              />
            </div>

            {/* Translation Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 flex-1">
                <Globe className="w-4 h-4 text-[#0284C7] shrink-0" />
                <label
                  htmlFor={`${baseId}-language`}
                  className="text-xs font-semibold text-[#4B5563] whitespace-nowrap"
                >
                  Translate to:
                </label>
                <select
                  id={`${baseId}-language`}
                  name="translatedLanguage"
                  value={formData.translatedLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  disabled={translating}
                  className="flex-1 bg-white border border-[#D1D5DB] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
              </div>

              {formData.translatedLanguage !== 'en' && (
                <button
                  type="button"
                  onClick={() => runTranslation(formData.translatedLanguage, formData.formalLetter)}
                  disabled={translating}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#F9FAFB] text-[#0284C7] border border-[#BAE6FD] transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {translating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Re-translate Letter</span>
                </button>
              )}
            </div>

            {(formData.translatedLanguage !== 'en' || formData.translatedLetter) && (
              <div>
                <label
                  htmlFor={`${baseId}-translatedLetter`}
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  {LANGUAGES.find((l) => l.code === formData.translatedLanguage)?.nativeName || 'Translated'} Document
                </label>
                {translating ? (
                  <div className="flex items-center justify-center gap-2 py-6 bg-white rounded-xl border border-[#E5E7EB]">
                    <Loader2 className="w-4 h-4 text-[#0284C7] animate-spin" />
                    <span className="text-xs text-[#6B7280]">
                      Translating to {LANGUAGES.find((l) => l.code === formData.translatedLanguage)?.name}...
                    </span>
                  </div>
                ) : (
                  <textarea
                    id={`${baseId}-translatedLetter`}
                    name="translatedLetter"
                    rows={6}
                    value={formData.translatedLetter}
                    onChange={(e) => updateField('translatedLetter', e.target.value)}
                    placeholder="Translated formal complaint letter..."
                    className="w-full bg-white border border-[#D1D5DB] border-l-4 border-l-[#F97316] rounded-xl px-4 py-3 text-xs sm:text-sm leading-relaxed text-[#1E293B] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] resize-y"
                  />
                )}
              </div>
            )}
          </fieldset>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 sm:px-6 py-4 border-t border-[#E5E7EB] bg-[#F9FAFB] shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-[#4B5563] bg-white hover:bg-[#F3F4F6] border border-[#D1D5DB] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default EditComplaintModal;

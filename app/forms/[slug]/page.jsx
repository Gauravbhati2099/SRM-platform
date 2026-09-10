'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Send } from 'lucide-react';
import AuthGate from '../../../src/AuthGate';
import { createRequestFromApi, saveRequest } from '../../../src/requestStore';
import { useCurrentUser } from '../../../src/AuthGate';
import PortalNav from '../../../src/PortalNav';

const forms = {
  'sap-user': {
    title: 'SAP User Add Form',
    intro: 'Create a new SAP User ID for an employee and document the required access, approvals, IT creation details, and user acknowledgement. Do not use this form for changes to an existing user, password problems, or authorization errors.',
    sections: [
      { title: 'Form Information', fields: [['priority', 'Priority', 'select', true, undefined, ['Normal', 'Urgent']], ['initiatedBy', 'Initiated by', 'select', true, undefined, ['Employee / User', 'Department Head', 'Process Owner', 'IT Department', 'SAP Team', 'HR', 'Audit / Management']]] },
      { title: 'Initiator Details', fields: [['initiatorName', 'Initiator name', 'text', true], ['initiatorEmployeeCode', 'Initiator employee code', 'text', true], ['initiatorDepartment', 'Initiator department', 'select', true, undefined, ['HR', 'Engineering', 'Research', 'Marketing', 'IT']], ['initiatorEmail', 'Initiator official email ID', 'email', true]] },
      { title: 'Employee Details', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['employeeCompany', "Employee's company", 'select', true], ['plantCodeOne', "Employee's plant code", 'select', true], ['plantCodeTwo', "Employee's plant code", 'select', true], ['plantCodeThree', "Employee's plant code", 'select', true], ['plantCodeFour', "Employee's plant code", 'select', true], ['plantCodeFive', "Employee's plant code", 'select', true], ['employeeDepartment', "Employee's department name", 'select', true], ['employeeDesignation', "Employee's designation", 'text', true], ['reportingManager', "Employee's reporting manager", 'text', true]] },
      { title: 'Contact Details', intro: 'If no official email or mobile number is available, enter personal details in the official fields.', fields: [['officialEmail', "Employee's official email ID", 'email', true], ['personalEmail', "Employee's personal email ID", 'email', false], ['officialMobile', "Employee's official mobile number", 'tel', true], ['personalMobile', "Employee's personal mobile number", 'tel', false]] },
      { title: 'SAP Access Details', fields: [['accessPriority', 'Priority', 'select', false, undefined, ['Normal', 'Urgent']], ['sapSystems', 'Required SAP system', 'multiselect', true, undefined, ['PRD', 'QAS', 'DEV']], ['sapModules', 'Required SAP module', 'multiselect', true, undefined, ['FI', 'CO', 'MM', 'SD', 'PP', 'PHCM / HR', 'PS', 'PM']], ['referenceUser', 'Reference SAP User ID (if any)', 'text', false], ['requiredAccess', 'Required SAP access', 'select', true, undefined, ['Full Access', 'Partial Access', 'New Access Only']], ['tcodes', 'Required SAP T-Codes', 'textarea', true], ['remarks', 'Reason / remarks', 'textarea', true]] },
      { title: 'Department Head Details', fields: [['departmentHeadName', "Employee's department head name", 'text', true], ['departmentHeadEmail', 'Department head official email ID', 'email', true]] },
    ],
  },
  'sap-user-change': {
    title: 'SAP User Master Data Change Request Form (F-02)',
    intro: 'Request an approved change to an existing SAP user master record or access profile.',
    sections: [{ title: 'User Change Details', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['sapUserId', 'Existing SAP User ID', 'text', true], ['changeType', 'Change type', 'select', true, undefined, ['Master data change', 'Access addition', 'Access removal', 'Role change']], ['currentDetails', 'Current details', 'textarea', true], ['requestedDetails', 'Requested change', 'textarea', true], ['reason', 'Reason / remarks', 'textarea', true], ['managerEmail', 'Approver official email ID', 'email', true]] }],
  },
  'sap-authorization': {
    title: 'SAP Authorization Issue / Access Error Request Form (F-04)',
    intro: 'Report an SAP authorization issue or access error with enough detail for IT and the SAP team to investigate.',
    sections: [{ title: 'Issue Details', fields: [['employeeName', 'Employee name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['system', 'SAP system', 'select', true, undefined, ['PRD', 'QAS', 'DEV']], ['issueType', 'Issue type', 'select', true, undefined, ['Authorization error', 'Access denied', 'Missing role', 'Transaction error']], ['transaction', 'Transaction or application', 'text', true], ['errorMessage', 'Error message', 'textarea', true], ['businessImpact', 'Business impact / remarks', 'textarea', true], ['contactEmail', 'Official email ID', 'email', true]] }],
  },
  'sap-exit': {
    title: 'SAP Employee Exit / User Deactivation & Replacement Form (F-05)',
    intro: 'Request deactivation or replacement of SAP access when an employee exits or changes role.',
    sections: [{ title: 'Employee Exit Details', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['lastWorkingDay', 'Last working day', 'date', true], ['action', 'Required action', 'select', true, undefined, ['Deactivate user', 'Create replacement user', 'Deactivate and create replacement']], ['replacementEmployee', 'Replacement employee name', 'text', false], ['replacementCode', 'Replacement employee code', 'text', false], ['managerEmail', 'Reporting manager official email ID', 'email', true], ['remarks', 'Reason / remarks', 'textarea', true]] }],
  },
  'sap-account-support': {
    title: 'SAP User Account Support Request Form (F-06)',
    intro: 'Request help with an SAP user account, login, or account-related support issue.',
    sections: [{ title: 'Support Request', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['issueType', 'Issue type', 'select', true, undefined, ['Login problem', 'Locked account', 'Password issue', 'Other account support']], ['officialEmail', 'Official email ID', 'email', true], ['description', 'Describe the issue', 'textarea', true]] }],
  },
  'sap-emergency-access': {
    title: 'SAP Temporary / Emergency Access Request Form (F-07)',
    intro: 'Request time-bound SAP access with a clear reason, approver, and start and end time.',
    sections: [{ title: 'Temporary Access Details', fields: [['requesterName', 'Requester name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['systems', 'Required SAP systems', 'multiselect', true, undefined, ['PRD', 'QAS', 'DEV']], ['accessRequired', 'Access required', 'textarea', true], ['startTime', 'Access start', 'datetime-local', true], ['endTime', 'Access end', 'datetime-local', true], ['reason', 'Reason / business impact', 'textarea', true], ['approverEmail', 'Approver official email ID', 'email', true]] }],
  },
  'sap-access-review': {
    title: 'SAP Periodic User Access Review / Revalidation Form (F-08)',
    intro: 'Review existing SAP access and record whether it should be retained, changed, or removed.',
    sections: [{ title: 'Access Review', fields: [['reviewerName', 'Reviewer name', 'text', true], ['reviewPeriod', 'Review period', 'text', true], ['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['system', 'SAP system', 'select', true, undefined, ['PRD', 'QAS', 'DEV']], ['accessDecision', 'Access decision', 'select', true, undefined, ['Retain access', 'Change access', 'Remove access']], ['comments', 'Review comments', 'textarea', true], ['reviewerEmail', 'Reviewer official email ID', 'email', true]] }],
  },
  'sap-customer': {
    title: 'SAP Customer Add Form',
    intro: 'Create a new customer record in SAP for sales, billing, delivery, accounts receivable, or another approved business process. Check for duplicates and use official business documents when completing this request.',
    sections: [
      { title: 'Requester / Employee Details', fields: [['reportingManager', "Employee reporting manager", 'text', true], ['designation', 'Employee designation', 'text', true], ['employeeDepartment', 'Employee department name', 'select', true], ['employeeCompany', 'Employee company', 'select', true]] },
      { title: 'General Details', fields: [['bpRole', 'Select BP role', 'select', true], ['groupingCode', 'Grouping code', 'select', true], ['nameOne', 'Name - 1', 'text', true], ['nameTwo', 'Name - 2', 'text', false]] },
      { title: 'Address Details', fields: [['careOf', 'C/O', 'text', true], ['streetHouseNumber', 'Street / house number', 'text', true], ['streetTwo', 'Street 2', 'text', false], ['streetThree', 'Street 3', 'text', false], ['streetFour', 'Street 4', 'text', false], ['city', 'City', 'text', true], ['postalCode', 'Postal code', 'number', false], ['country', 'Country', 'select', true], ['regionOne', 'Region', 'select', true], ['regionTwo', 'Region', 'select', true]] },
      { title: 'Communication', fields: [['mobileNumber', 'Mobile number', 'number', false], ['email', 'Email', 'email', false], ['language', 'Language', 'text', false]] },
      { title: 'Company & Tax', fields: [['gstNumber', 'GST number', 'number', true], ['pan', 'PAN', 'text', true, 10], ['bpType', 'BP type', 'select', true], ['industrySector', 'Industry sector', 'text', true], ['reconciliationAccount', 'Rec account', 'select', true]] },
      { title: 'Sales Data', fields: [['distribution', 'Distribution', 'select', true], ['salesDistrict', 'Sales district', 'select', false], ['salesGroupOne', 'Sales group', 'select', false], ['salesGroupTwo', 'Sales group', 'select', false], ['currency', 'Currency', 'select', false], ['salesRepresentative', 'Sales representative', 'number', true]] },
    ],
  },
  'sap-vendor': {
    title: 'SAP Vendor Add Form',
    intro: 'Submit the supplier information needed for review and SAP vendor setup.',
    fields: [
      ['vendorName', 'Vendor or company name', 'text'], ['vendorGroup', 'Vendor group', 'text'], ['contactName', 'Primary contact name', 'text'],
      ['contactEmail', 'Contact email', 'email'], ['phone', 'Contact phone', 'tel'], ['address', 'Registered address', 'textarea'], ['taxDetails', 'GST, PAN, or tax details', 'textarea'], ['bankDetails', 'Bank and payment details', 'textarea'],
    ],
  },
  'sap-material': {
    title: 'SAP Material Add Form',
    intro: 'Request a material master record with the details required by SAP.',
    fields: [
      ['materialDescription', 'Material description', 'text'], ['materialType', 'Material type', 'text'], ['baseUnit', 'Base unit of measure', 'text'],
      ['plant', 'Plant or storage location', 'text'], ['purchasingGroup', 'Purchasing group', 'text'], ['specification', 'Material specification and notes', 'textarea'],
    ],
  },
};

function Field({ name, label, type, value, onChange, required = true, maxLength, options = [], number }) {
  const props = { id: name, name, value, onChange, required, maxLength, min: name === 'salesRepresentative' ? 0 : undefined, max: name === 'salesRepresentative' ? 9999 : undefined, placeholder: type === 'select' || type === 'multiselect' ? 'Select an option' : `Enter ${label.toLowerCase()}` };
  const hasOptions = options.length > 0;
  const controlType = type === 'select' && !hasOptions ? 'text' : type;
  const controlProps = { ...props, placeholder: controlType === 'text' && type === 'select' ? 'Enter or select a value' : props.placeholder };
  return <label className={`native-form__field native-form__field--${controlType}`} htmlFor={name}><span>{number}. {label}{required ? ' *' : ''}</span>{type === 'textarea' ? <textarea {...props} rows={4} /> : type === 'select' && hasOptions ? <select {...props}><option value="">Select an option</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select> : type === 'multiselect' ? <select {...props} multiple>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select> : <input {...controlProps} type={controlType} />}</label>;
}

function NativeFormPage({ params }) {
  const { slug } = use(params);
  const form = forms[slug];
  const [values, setValues] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [requestId, setRequestId] = useState('');
  const user = useCurrentUser();

  if (!form) return <main className="native-form-page"><p className="eyebrow">FORM NOT FOUND <span /></p><h1>This form is unavailable.</h1><Link className="native-form__back" href="/">Return to service desk</Link></main>;
  function update(event) { const value = event.target.multiple ? [...event.target.selectedOptions].map((option) => option.value) : event.target.value; setValues((current) => ({ ...current, [event.target.name]: value })); }
  async function submit(event) {
    event.preventDefault();
    const fallback = { id: `TS-${Date.now().toString(36).toUpperCase()}`, title: form.title, category: 'SAP', status: 'Submitted', submittedAt: new Date().toISOString(), slug, details: values, requesterEmail: user?.email };
    try {
      const request = await createRequestFromApi({ title: form.title, category: 'SAP', slug, details: values });
      saveRequest({ ...request, requesterEmail: user?.email }); setRequestId(request.id);
    } catch { saveRequest(fallback); setRequestId(fallback.id); }
    setSubmitted(true);
  }

  const sections = form.sections || [{ title: 'Request details', fields: form.fields }];
  let questionNumber = 0;
  return <main className="native-form-page"><PortalNav /><div className="native-form-page__top"><Link className="native-form__back" href="/"><ArrowLeft size={16} /> Service desk</Link><span className="native-form-page__tag">SAP REQUEST</span></div><section className="native-form-card" aria-labelledby="native-form-title">{submitted ? <div className="native-form-success"><span className="native-form-success__icon"><Check size={25} /></span><p className="eyebrow">REQUEST RECEIVED <span /></p><h1>Thank you.</h1><p>Your {form.title.replace(' Form', '').toLowerCase()} request has been recorded successfully.</p><div className="native-form__reference"><span>Request number</span><strong>{requestId}</strong></div><p>Keep this number. Use it in Request Tracker to check your request status.</p><a className="native-form__email" href={`mailto:it-ops@tempsens.com?subject=Service request ${requestId}&body=My Tempsens service request reference is ${requestId}.`}>Email this reference</a><Link className="native-form__submit native-form__submit--link" href="/requests">Open request tracker</Link></div> : <><p className="eyebrow">IT SERVICE DESK <span /> 01</p><h1 id="native-form-title">{form.title}</h1><p className="native-form__intro">{form.intro} Fields marked with * are required.</p><form className="native-form" onSubmit={submit}>{sections.map((section) => <section className="native-form__section" key={section.title}><h2>{section.title}</h2>{section.intro && <p className="native-form__section-intro">{section.intro}</p>}<div className="native-form__grid">{section.fields.map(([name, label, type, required = true, maxLength, options = []]) => { questionNumber += 1; return <Field key={name} name={name} label={label} type={type} number={questionNumber} value={values[name] || (type === 'multiselect' ? [] : '')} onChange={update} required={required} maxLength={maxLength} options={options} />; })}</div></section>)}<div className="native-form__actions"><p>Do not include passwords, MFA codes, or SAP credentials.</p><button className="native-form__submit" type="submit"><Send size={16} /> Submit request</button></div></form></>}</section></main>;
}

export default function FormPage({ params }) {
  return <AuthGate><NativeFormPage params={params} /></AuthGate>;
}

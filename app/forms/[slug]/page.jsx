'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Send } from 'lucide-react';
import AuthGate, { useCurrentUser } from '../../../src/AuthGate';
import { createRequestFromApi, saveRequest } from '../../../src/requestStore';
import PortalNav from '../../../src/PortalNav';

const forms = {
  'sap-user': {
    title: 'SAP User Add Form',
    intro: 'Create a new SAP User ID for an employee and document the required access, approvals, IT creation details, and user acknowledgement. Do not use this form for changes to an existing user, password problems, or authorization errors.',
    sections: [
      { title: 'Form Information', fields: [['priority', 'Priority', 'select', true, undefined, ['Normal', 'Urgent']], ['initiatedBy', 'Initiated by', 'select', true, undefined, ['Employee / User', 'Department Head', 'Process Owner', 'IT Department', 'SAP Team', 'HR', 'Audit / Management']]] },
      { title: 'Initiator Details', fields: [['initiatorName', 'Initiator name', 'text', true], ['initiatorEmployeeCode', 'Initiator employee code', 'text', true], ['initiatorDepartment', 'Initiator department', 'select', true, undefined, ['HR', 'Engineering', 'Research', 'Marketing', 'IT']], ['initiatorEmail', 'Initiator official email ID', 'email', true]] },
      { title: 'Employee Details', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['employeeCompany', "Employee's company", 'select', true], ['plantCodes', 'Plant code(s) required (separate multiple codes with commas)', 'text', true], ['employeeDepartment', "Employee's department", 'select', true], ['employeeDesignation', "Employee's designation", 'text', true], ['reportingManager', "Employee's reporting manager", 'text', true]] },
      { title: 'Contact Details', intro: 'If no official email or mobile number is available, enter personal details in the official fields.', fields: [['officialEmail', "Employee's official email ID", 'email', true], ['personalEmail', "Employee's personal email ID", 'email', false], ['officialMobile', "Employee's official mobile number", 'tel', true], ['personalMobile', "Employee's personal mobile number", 'tel', false]] },
      { title: 'SAP Access Details', fields: [['sapSystems', 'Which SAP systems are required?', 'multiselect', true, undefined, ['PRD', 'QAS', 'DEV']], ['sapModules', 'Which SAP modules are required?', 'multiselect', true, undefined, ['FI', 'CO', 'MM', 'SD', 'PP', 'PHCM / HR', 'PS', 'PM']], ['referenceUser', 'Reference SAP User ID (if any)', 'text', false], ['requiredAccess', 'What level of access is required?', 'select', true, undefined, ['Full Access', 'Partial Access', 'New Access Only']], ['tcodes', 'Which SAP T-Codes are required?', 'textarea', true], ['remarks', 'Why is this access needed?', 'textarea', true]] },
      { title: 'Department Head Details', fields: [['departmentHeadName', "Employee's department head name", 'text', true], ['departmentHeadEmail', 'Department head official email ID', 'email', true]] },
    ],
  },
  'sap-user-change': {
    title: 'SAP User Master Data Change Request Form (F-02)',
    intro: 'Request an approved change to an existing SAP user master record or access profile.',
    sections: [
      { title: 'User Details', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['sapUserId', 'Existing SAP User ID', 'text', true]] },
      { title: 'Change Requested', fields: [['changeType', 'What needs to change?', 'select', true, undefined, ['Master data change', 'Access addition', 'Access removal', 'Role change']], ['currentDetails', 'What are the current details or access?', 'textarea', true], ['requestedDetails', 'What should the new details or access be?', 'textarea', true], ['reason', 'Why is this change needed?', 'textarea', true]] },
      { title: 'Approval', fields: [['managerEmail', 'Approver official email ID', 'email', true]] },
    ],
  },
  'sap-authorization': {
    title: 'SAP Authorization Issue / Access Error Request Form (F-04)',
    intro: 'Report an SAP authorization issue or access error with enough detail for IT and the SAP team to investigate.',
    sections: [
      { title: 'Account Details', fields: [['employeeName', 'Employee name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['system', 'Which SAP system were you using?', 'select', true, undefined, ['PRD', 'QAS', 'DEV']]] },
      { title: 'What Happened?', fields: [['issueType', 'What kind of access error occurred?', 'select', true, undefined, ['Authorization error', 'Access denied', 'Missing role', 'Transaction error']], ['transaction', 'Which transaction or application were you using?', 'text', true], ['errorMessage', 'What error message did you see?', 'textarea', true], ['stepsToReproduce', 'What were you doing when the error appeared?', 'textarea', false], ['businessImpact', 'How is this affecting your work?', 'textarea', true]] },
      { title: 'Contact', fields: [['contactEmail', 'Official email ID for follow-up', 'email', true]] },
    ],
  },
  'sap-exit': {
    title: 'SAP Employee Exit / User Deactivation & Replacement Form (F-05)',
    intro: 'Request deactivation or replacement of SAP access when an employee exits or changes role.',
    sections: [
      { title: 'Employee Leaving', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['lastWorkingDay', 'Last working day', 'date', true]] },
      { title: 'Access Action', fields: [['action', 'What should happen to the SAP account?', 'select', true, undefined, ['Deactivate user', 'Create replacement user', 'Deactivate and create replacement']], ['replacementEmployee', 'Replacement employee name, if applicable', 'text', false], ['replacementCode', 'Replacement employee code, if applicable', 'text', false]] },
      { title: 'Manager Approval', fields: [['managerEmail', 'Reporting manager official email ID', 'email', true], ['remarks', 'Additional context or reason', 'textarea', true]] },
    ],
  },
  'sap-account-support': {
    title: 'SAP User Account Support Request Form (F-06)',
    intro: 'Request help with an SAP user account, login, or account-related support issue.',
    sections: [
      { title: 'Your Account', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['officialEmail', 'Official email ID', 'email', true]] },
      { title: 'Support Needed', intro: 'Never enter your password or MFA code in this form.', fields: [['issueType', 'What do you need help with?', 'select', true, undefined, ['Login problem', 'Locked account', 'Password issue', 'Other account support']], ['description', 'Describe what happened and any error message', 'textarea', true]] },
    ],
  },
  'sap-emergency-access': {
    title: 'SAP Temporary / Emergency Access Request Form (F-07)',
    intro: 'Request time-bound SAP access with a clear reason, approver, and start and end time.',
    sections: [
      { title: 'Requester', fields: [['requesterName', 'Requester name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true]] },
      { title: 'Temporary Access', intro: 'Select the systems needed and specify the access window. Access should be limited to the time required.', fields: [['systems', 'Which SAP systems are needed?', 'multiselect', true, undefined, ['PRD', 'QAS', 'DEV']], ['accessRequired', 'What tasks or transactions must be completed?', 'textarea', true], ['startTime', 'When should access begin?', 'datetime-local', true], ['endTime', 'When should access end?', 'datetime-local', true], ['reason', 'Why is temporary access required?', 'textarea', true]] },
      { title: 'Approval', fields: [['approverEmail', 'Approver official email ID', 'email', true]] },
    ],
  },
  'sap-access-review': {
    title: 'SAP Periodic User Access Review / Revalidation Form (F-08)',
    intro: 'Review existing SAP access and record whether it should be retained, changed, or removed.',
    sections: [
      { title: 'Review Details', fields: [['reviewerName', 'Reviewer name', 'text', true], ['reviewPeriod', 'Review period', 'text', true], ['reviewerEmail', 'Reviewer official email ID', 'email', true]] },
      { title: 'User and Access', fields: [['employeeCode', 'Employee code', 'text', true], ['employeeName', 'Employee name', 'text', true], ['sapUserId', 'SAP User ID', 'text', true], ['system', 'Which SAP system is being reviewed?', 'select', true, undefined, ['PRD', 'QAS', 'DEV']]] },
      { title: 'Review Decision', fields: [['accessDecision', 'What should happen to this access?', 'select', true, undefined, ['Retain access', 'Change access', 'Remove access']], ['comments', 'Explain the decision or changes needed', 'textarea', true]] },
    ],
  },
  'sap-customer': {
    title: 'SAP Customer Add Form',
    intro: 'Create a new customer record in SAP for sales, billing, delivery, accounts receivable, or another approved business process. Check for duplicates and use official business documents when completing this request.',
    sections: [
      { title: 'Requester / Employee Details', fields: [['reportingManager', "Employee reporting manager", 'text', true], ['designation', 'Employee designation', 'text', true], ['employeeDepartment', 'Employee department name', 'select', true], ['employeeCompany', 'Employee company', 'select', true]] },
      { title: 'General Details', fields: [['bpRole', 'Select BP role', 'select', true], ['groupingCode', 'Grouping code', 'select', true], ['nameOne', 'Name - 1', 'text', true], ['nameTwo', 'Name - 2', 'text', false]] },
      { title: 'Address Details', fields: [['careOf', 'Care of (C/O)', 'text', true], ['streetHouseNumber', 'Street and house number', 'text', true], ['streetTwo', 'Address line 2', 'text', false], ['streetThree', 'Address line 3', 'text', false], ['streetFour', 'Address line 4', 'text', false], ['city', 'City', 'text', true], ['postalCode', 'Postal code', 'text', false], ['country', 'Country', 'select', true], ['region', 'State or region', 'select', true]] },
      { title: 'Communication', fields: [['mobileNumber', 'Mobile number', 'tel', false], ['email', 'Email', 'email', false], ['language', 'Language', 'text', false]] },
      { title: 'Company & Tax', fields: [['gstNumber', 'GST number', 'text', true], ['pan', 'PAN', 'text', true, 10], ['bpType', 'BP type', 'select', true], ['industrySector', 'Industry sector', 'text', true], ['reconciliationAccount', 'Reconciliation account', 'select', true]] },
      { title: 'Sales Data', fields: [['distribution', 'Distribution channel', 'select', true], ['salesDistrict', 'Sales district', 'select', false], ['salesGroup', 'Sales group', 'select', false], ['currency', 'Currency', 'select', false], ['salesRepresentative', 'Sales representative ID', 'text', true]] },
    ],
  },
  'sap-vendor': {
    title: 'SAP Vendor Add Form',
    intro: 'Submit the supplier information needed for review and SAP vendor setup.',
    sections: [
      { title: 'Supplier Profile', fields: [['vendorName', 'Vendor or company name', 'text', true], ['vendorGroup', 'Vendor group, if known', 'text', false]] },
      { title: 'Contact and Address', fields: [['contactName', 'Primary contact name', 'text', true], ['contactEmail', 'Contact email', 'email', true], ['phone', 'Contact phone', 'tel', false], ['address', 'Registered business address', 'textarea', true]] },
      { title: 'Tax and Payment Setup', intro: 'Provide only business information required for vendor setup. Do not enter online banking passwords or PINs.', fields: [['taxDetails', 'Tax registration details (GST, PAN, or equivalent)', 'textarea', true], ['bankDetails', 'Payment account details required for vendor setup', 'textarea', true]] },
    ],
  },
  'sap-material': {
    title: 'SAP Material Add Form',
    intro: 'Request a material master record with the details required by SAP.',
    sections: [
      { title: 'Material Identity', fields: [['materialDescription', 'What material should be created?', 'text', true], ['materialType', 'Material type, if known', 'text', false], ['baseUnit', 'Base unit of measure', 'text', true]] },
      { title: 'Procurement and Specifications', fields: [['plant', 'Plant or storage location', 'text', true], ['purchasingGroup', 'Purchasing group, if known', 'text', false], ['specification', 'Specifications, intended use, and other relevant details', 'textarea', true]] },
    ],
  },
};

function Field({ name, label, type, value, onChange, required = true, maxLength, options = [], number, showError = false }) {
  if (type === 'multiselect') {
    const errorId = `${name}-error`;
    return <fieldset className="native-form__field native-form__field--choices" id={`${name}-group`} aria-describedby={`${name}-hint${showError ? ` ${errorId}` : ''}`} aria-invalid={showError || undefined}>
      <legend><span className="native-form__question-number">{number}</span>{label}{required ? ' *' : ''}</legend>
      <p className="native-form__field-hint" id={`${name}-hint`}>Select all that apply.</p>
      <div className="native-form__choice-grid">
        {options.map((option, index) => <label className={`native-form__choice${value.includes(option) ? ' is-selected' : ''}`} key={option} htmlFor={`${name}-${index}`}>
          <input id={`${name}-${index}`} type="checkbox" name={name} value={option} checked={value.includes(option)} onChange={onChange} />
          <span className="native-form__choice-check" aria-hidden="true" />
          <span>{option}</span>
        </label>)}
      </div>
      {showError && <p className="native-form__field-error" id={errorId} role="alert">Choose at least one option to continue.</p>}
    </fieldset>;
  }

  const hasOptions = options.length > 0;
  const controlType = type === 'select' && !hasOptions ? 'text' : type;
  const props = { id: name, name, value, onChange, required, maxLength, placeholder: type === 'select' ? 'Enter a value' : `Enter ${label.toLowerCase()}` };
  return <label className={`native-form__field native-form__field--${controlType}`} htmlFor={name}>
    <span className="native-form__field-label"><span className="native-form__question-number">{number}</span><span>{label}{required ? ' *' : ''}</span></span>
    {type === 'textarea' ? <textarea {...props} rows={4} /> : type === 'select' && hasOptions ? <select {...props}><option value="">Choose an option</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select> : <input {...props} type={controlType} />}
  </label>;
}

function NativeFormPage({ params }) {
  const { slug } = use(params);
  const form = forms[slug];
  const [values, setValues] = useState({});
  const [currentStep, setCurrentStep] = useState(0);
  const [showMultiSelectError, setShowMultiSelectError] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [submissionError, setSubmissionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const user = useCurrentUser();
  const sections = form?.sections || (form ? [{ title: 'Request details', fields: form.fields }] : []);

  if (!form) return <main className="native-form-page"><p className="eyebrow">FORM NOT FOUND <span /></p><h1>This form is unavailable.</h1><Link className="native-form__back" href="/">Return to service desk</Link></main>;
  const activeSection = sections[currentStep];
  const questionOffset = sections.slice(0, currentStep).reduce((total, section) => total + section.fields.length, 0);
  const progress = Math.round(((currentStep + 1) / sections.length) * 100);

  function update(event) {
    const { name, value, checked, type } = event.target;
    setValues((current) => {
      if (type === 'checkbox') {
        const selected = current[name] || [];
        return { ...current, [name]: checked ? [...selected, value] : selected.filter((item) => item !== value) };
      }
      return { ...current, [name]: value };
    });
    setShowMultiSelectError(false);
  }

  async function submit(event) {
    event.preventDefault();
    const missingChoice = activeSection.fields.find(([name, , type, required = true]) => type === 'multiselect' && required && !(values[name] || []).length);
    if (missingChoice) {
      setShowMultiSelectError(true);
      document.getElementById(`${missingChoice[0]}-group`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setShowMultiSelectError(false);
    setSubmissionError('');
    if (currentStep < sections.length - 1) {
      setCurrentStep((step) => step + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);
    try {
      const request = await createRequestFromApi({ title: form.title, category: 'SAP', slug, details: values });
      saveRequest({ ...request, requesterEmail: user?.email });
      setRequestId(request.id);
      setSubmitted(true);
    } catch {
      setSubmissionError('Your request could not be submitted. Check the service connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function goBack() {
    setCurrentStep((step) => Math.max(0, step - 1));
    setShowMultiSelectError(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return <main className="native-form-page">
    <PortalNav />
    <div className="native-form-page__top"><Link className="native-form__back" href="/"><ArrowLeft size={16} /> Service desk</Link><span className="native-form-page__tag">SAP REQUEST</span></div>
    <section className="native-form-card" aria-labelledby="native-form-title">
      {submitted ? <div className="native-form-success">
        <span className="native-form-success__icon"><Check size={25} /></span>
        <p className="eyebrow">REQUEST RECEIVED <span /></p>
        <h1>Thank you.</h1>
        <p>Your {form.title.replace(' Form', '').toLowerCase()} request has been recorded successfully.</p>
        <div className="native-form__reference"><span>Request number</span><strong>{requestId}</strong></div>
        <p>Keep this number. Use it in Request Tracker to check your request status.</p>
        <a className="native-form__email" href={`mailto:it-ops@tempsens.com?subject=Service request ${requestId}&body=My Tempsens service request reference is ${requestId}.`}>Email this reference</a>
        <Link className="native-form__submit native-form__submit--link" href="/requests">Open request tracker</Link>
      </div> : <>
        <p className="eyebrow">IT SERVICE DESK <span /> SAP REQUEST</p>
        <h1 id="native-form-title">{form.title}</h1>
        <p className="native-form__intro">{form.intro} Fields marked with * are required.</p>
        <div className="native-form__progress">
          <div className="native-form__progress-label"><span>Step {currentStep + 1} of {sections.length}</span><strong>{progress}% complete</strong></div>
          <div className="native-form__progress-track" role="progressbar" aria-label="Form completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress} aria-valuetext={`Step ${currentStep + 1} of ${sections.length}`}>
            <span style={{ width: `${progress}%` }} />
          </div>
        </div>
        <form className="native-form" onSubmit={submit}>
          <section className="native-form__section" aria-labelledby="native-form-step-title">
            <div className="native-form__step-heading">
              <div><p className="native-form__step-label">STEP {String(currentStep + 1).padStart(2, '0')}</p><h2 id="native-form-step-title">{activeSection.title}</h2></div>
              <span>{activeSection.fields.length} {activeSection.fields.length === 1 ? 'question' : 'questions'}</span>
            </div>
            {activeSection.intro && <p className="native-form__section-intro">{activeSection.intro}</p>}
            <div className="native-form__grid">{activeSection.fields.map(([name, label, type, required = true, maxLength, options = []], index) => <Field key={name} name={name} label={label} type={type} number={questionOffset + index + 1} value={values[name] || (type === 'multiselect' ? [] : '')} onChange={update} required={required} maxLength={maxLength} options={options} showError={showMultiSelectError && type === 'multiselect' && required && !(values[name] || []).length} />)}</div>
          </section>
          <div className="native-form__actions">
            <p>Do not include passwords, MFA codes, or SAP credentials.</p>
            <div className="native-form__action-buttons">
              {currentStep > 0 && <button className="native-form__previous" type="button" onClick={goBack}><ArrowLeft size={16} /> Previous</button>}
              <button className="native-form__submit" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Submitting...' : currentStep === sections.length - 1 ? <><Send size={16} /> Submit request</> : <>Continue <ArrowRight size={16} /></>}</button>
            </div>
          </div>
          {submissionError && <p className="native-form__submit-error" role="alert">{submissionError}</p>}
        </form>
      </>}
    </section>
  </main>;
}

export default function FormPage({ params }) {
  return <AuthGate><NativeFormPage params={params} /></AuthGate>;
}

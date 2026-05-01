import { useMemo, useRef, useState } from 'react';
import { useCOGSState } from './hooks/useCOGSState';
import COGSHeader from './components/COGSHeader';
import StepNav from './components/StepNav';
import ImpactStep from './components/ImpactStep';
import FeatureInfoStep from './components/FeatureInfoStep';
import ApiStep from './components/ApiStep';
import NetworkStep from './components/NetworkStep';
import StorageStep from './components/StorageStep';
import OtherCostsStep from './components/OtherCostsStep';
import ReviewStep from './components/ReviewStep';
import BugReportButton from './components/BugReportButton';
import BugReportModal from './components/BugReportModal';
import './App.css';

// All possible steps in order
const ALL_STEPS = [
  { key: 'impact', label: 'Impact Areas', icon: '🎯', alwaysShow: true },
  { key: 'info', label: 'Feature Info', icon: '📋', alwaysShow: true },
  { key: 'apis', label: 'APIs', icon: '🔌', impactKey: 'apis' },
  { key: 'network', label: 'Network', icon: '🌐', impactKey: 'network' },
  { key: 'storage', label: 'Storage', icon: '💾', impactKey: 'storage' },
  { key: 'other', label: 'Other Costs', icon: '📦', impactKey: 'other' },
  { key: 'review', label: 'Review', icon: '📊', alwaysShow: true },
];

function App() {
  const state = useCOGSState();
  const { step, setStep, results, impacts } = state;
  const [isBugReportOpen, setIsBugReportOpen] = useState(false);
  const appRef = useRef(null);

  // Build the active steps list based on selected impacts
  const activeSteps = useMemo(() =>
    ALL_STEPS.filter(s => s.alwaysShow || impacts[s.impactKey]),
    [impacts]
  );

  const currentStep = activeSteps[step] || activeSteps[0] || ALL_STEPS[0];
  const currentStepKey = currentStep.key;
  const next = () => setStep(s => Math.min(s + 1, activeSteps.length - 1));
  const back = () => setStep(s => Math.max(s - 1, 0));
  const bugReportContext = useMemo(() => ({
    featureName: state.featureName,
    contacts: state.contacts,
    currentStepKey: currentStep.key,
    currentStepLabel: currentStep.label,
    impacts,
    inputs: {
      apis: state.apis,
      network: state.network,
      storage: state.storage,
      other: state.other,
    },
    results,
  }), [
    currentStep.key,
    currentStep.label,
    impacts,
    results,
    state.apis,
    state.contacts,
    state.featureName,
    state.network,
    state.other,
    state.storage,
  ]);

  return (
    <>
      <div className="app" ref={appRef}>
        <COGSHeader results={results} />
        <div className="app-body">
          <StepNav steps={activeSteps} step={step} setStep={setStep} onStartNew={state.resetAll} />
          <main className="main-content">
            {currentStepKey === 'impact' && (
              <ImpactStep
                impacts={impacts}
                setImpacts={state.setImpacts}
                onNext={next}
              />
            )}
            {currentStepKey === 'info' && (
              <FeatureInfoStep
                featureName={state.featureName}
                setFeatureName={state.setFeatureName}
                contacts={state.contacts}
                setContacts={state.setContacts}
                onNext={next}
                onBack={back}
              />
            )}
            {currentStepKey === 'apis' && (
              <ApiStep
                apis={state.apis}
                addApi={state.addApi}
                updateApi={state.updateApi}
                removeApi={state.removeApi}
                onNext={next}
                onBack={back}
              />
            )}
            {currentStepKey === 'network' && (
              <NetworkStep
                network={state.network}
                updateNetwork={state.updateNetwork}
                onNext={next}
                onBack={back}
              />
            )}
            {currentStepKey === 'storage' && (
              <StorageStep
                storage={state.storage}
                updateStorage={state.updateStorage}
                onNext={next}
                onBack={back}
              />
            )}
            {currentStepKey === 'other' && (
              <OtherCostsStep
                other={state.other}
                updateOther={state.updateOther}
                onNext={next}
                onBack={back}
              />
            )}
            {currentStepKey === 'review' && (
              <ReviewStep
                featureName={state.featureName}
                contacts={state.contacts}
                apis={state.apis}
                results={results}
                inputs={{ apis: state.apis, network: state.network, storage: state.storage, other: state.other }}
                onBack={back}
              />
            )}
          </main>
        </div>
      </div>
      <BugReportButton onClick={() => setIsBugReportOpen(true)} />
      <BugReportModal
        open={isBugReportOpen}
        onClose={() => setIsBugReportOpen(false)}
        captureTargetRef={appRef}
        context={bugReportContext}
      />
    </>
  );
}

export default App;

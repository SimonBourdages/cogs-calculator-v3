import { useState, useMemo, useCallback } from 'react';
import { calculateCOGS } from '../calc/engine';

const EMPTY_NETWORK = {
  userUpload: 0,
  userDownload: 0,
  inRegionS2SUpload: 0,
  inRegionS2SDownload: 0,
  crossRegionS2SUploadPeak: 0,
  crossRegionS2SDownloadPeak: 0,
  crossRegionS2SUploadOffPeak: 0,
  crossRegionS2SDownloadOffPeak: 0,
};

const EMPTY_STORAGE = {
  carryOverMonths: 0,
  avgFileSizeMB: 0,
};

const EMPTY_OTHER = {
  additionalFileUpdateOps: 0,
  monthlyRedisCOGS: 0,
  monthlyMeTACOGS: 0,
};

export function useCOGSState() {
  const [featureName, setFeatureName] = useState('');
  const [contacts, setContacts] = useState('');
  const [apis, setApis] = useState([]);
  const [network, setNetwork] = useState(EMPTY_NETWORK);
  const [storage, setStorage] = useState(EMPTY_STORAGE);
  const [other, setOther] = useState(EMPTY_OTHER);
  const [step, setStep] = useState(0);
  const [impacts, setImpacts] = useState({
    apis: false,
    network: false,
    storage: false,
    other: false,
  });

  const addApi = useCallback(() => {
    setApis(prev => [...prev, { name: '', rps: 0, meta: null }]);
  }, []);

  const updateApi = useCallback((index, updates) => {
    setApis(prev => prev.map((a, i) => i === index ? { ...a, ...updates } : a));
  }, []);

  const removeApi = useCallback((index) => {
    setApis(prev => prev.filter((_, i) => i !== index));
  }, []);

  const updateNetwork = useCallback((field, value) => {
    setNetwork(prev => ({ ...prev, [field]: Number(value) || 0 }));
  }, []);

  const updateStorage = useCallback((field, value) => {
    setStorage(prev => ({ ...prev, [field]: Number(value) || 0 }));
  }, []);

  const updateOther = useCallback((field, value) => {
    setOther(prev => ({ ...prev, [field]: Number(value) || 0 }));
  }, []);

  const resetAll = useCallback(() => {
    setFeatureName('');
    setContacts('');
    setApis([]);
    setNetwork(EMPTY_NETWORK);
    setStorage(EMPTY_STORAGE);
    setOther(EMPTY_OTHER);
    setStep(0);
    setImpacts({ apis: false, network: false, storage: false, other: false });
  }, []);

  const results = useMemo(
    () => calculateCOGS({ apis, network, storage, other }),
    [apis, network, storage, other]
  );

  return {
    featureName, setFeatureName,
    contacts, setContacts,
    apis, addApi, updateApi, removeApi,
    network, updateNetwork,
    storage, updateStorage,
    other, updateOther,
    step, setStep,
    impacts, setImpacts,
    resetAll,
    results,
  };
}

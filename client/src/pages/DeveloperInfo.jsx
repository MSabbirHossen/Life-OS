import { DeveloperInfo as DeveloperCard } from '../components/developer/DeveloperInfo';
import { useLanguage } from '../context/LanguageContext';

export const DeveloperInfo = () => {
  const { language } = useLanguage();
  return <DeveloperCard lang={language} />;
};

export default DeveloperInfo;

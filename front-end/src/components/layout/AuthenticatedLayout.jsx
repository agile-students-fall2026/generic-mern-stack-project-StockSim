import { useAuth } from '../../context/AuthContext.js'
import PracticeProvider from '../../features/market/PracticeProvider.jsx'
import AppLayout from './AppLayout.jsx'
import OnboardingTutorial from '../../features/onboarding/OnboardingTutorial.jsx'

export default function AuthenticatedLayout() {
  const { user } = useAuth()
  return <PracticeProvider key={user.id} accountId={user.id}><AppLayout /><OnboardingTutorial userId={user.id} /></PracticeProvider>
}

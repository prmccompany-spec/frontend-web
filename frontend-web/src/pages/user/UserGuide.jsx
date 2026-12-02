import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import UserGuideView from '../../components/UserGuideView/UserGuideView';
import memberGuide from '../../data/memberGuideContent';
import './UserGuide.css';

function UserGuide() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  return (
    <div className="mug-root">
      <div className="mug-content">
        <UserGuideView
          title="Member Portal User Guide"
          subtitle="What each page in your portal is for, and how to get the most out of it."
          sections={memberGuide}
        />
      </div>
    </div>
  );
}

export default UserGuide;

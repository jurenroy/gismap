import { RouterProvider } from 'react-router-dom';
import { PermissionProvider } from './context/PermissionContext';
import router from './router';

export default function App() {
  return (
    <PermissionProvider>
      <RouterProvider router={router} />
    </PermissionProvider>
  );
}
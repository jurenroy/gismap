import { RouterProvider } from 'react-router-dom';
import { MapTemplateProvider } from './context/MapTemplateContext';
import { PermissionProvider } from './context/PermissionContext';
import router from './router';

export default function App() {
  return (
    <PermissionProvider>
      <MapTemplateProvider>
        <RouterProvider router={router} />
      </MapTemplateProvider>
    </PermissionProvider>
  );
}
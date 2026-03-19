/**
 * App — root component with route configuration.
 *
 * Validates: Requirements 8.1, 8.2, 8.5
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import NavLayout from './components/layout/NavLayout';
import NoteList from './components/notes/NoteList';
import NoteEditPage from './components/notes/NoteEditPage';
import TrashList from './components/notes/TrashList';
import KnowledgeList from './components/knowledge/KnowledgeList';
import KnowledgeDetail from './components/knowledge/KnowledgeDetail';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<NavLayout />}>
          <Route index element={<Navigate to="/notes" replace />} />
          <Route path="notes" element={<NoteList />} />
          <Route path="notes/:id" element={<NoteEditPage />} />
          <Route path="knowledge" element={<KnowledgeList />} />
          <Route path="knowledge/:id" element={<KnowledgeDetail />} />
          <Route path="trash" element={<TrashList />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

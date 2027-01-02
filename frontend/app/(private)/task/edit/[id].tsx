import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeTimeout } from '../../../../constants/motion';
import { api, errorMessage } from '../../../../src/api';
import TaskForm from '../../../../src/components/TaskForm';
import { ErrorBox, ui } from '../../../../src/components/ui';
import { showAlert } from '../../../../src/dialog';
import { applyReminder } from '../../../../src/notifications';
import { fetchCategories } from '../../../../src/store/categorySlice';
import { useAppDispatch } from '../../../../src/store/hooks';
import { syncTask, updateTask } from '../../../../src/store/taskSlice';
import { colors } from '../../../../src/theme';
import type { PickedPhoto, Task, TaskInput } from '../../../../src/types';

export default function EditTaskScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const dispatch = useAppDispatch();
  const { schedule } = useSafeTimeout();
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setError('ID tugas tidak valid.');
      return;
    }
    setError(null);
    api.task(id).then(setTask, (e) => setError(errorMessage(e)));
  }, [id, attempt]);

  if (!task) {
    return (
      <View style={[ui.screen, ui.center]}>
        {error ? (
          <ErrorBox message={error} onRetry={() => setAttempt(attempt + 1)} />
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  const submit = async (input: TaskInput, photo: PickedPhoto | null) => {
    const result = await dispatch(updateTask({ id, body: input }));
    if (!updateTask.fulfilled.match(result)) {
      showAlert('Gagal menyimpan', result.payload ?? 'Coba lagi');
      throw new Error(result.payload ?? 'Gagal menyimpan');
    }

    void dispatch(fetchCategories());
    const problems: string[] = [];
    if (!(await applyReminder(result.payload))) problems.push('Pengingat gagal dijadwalkan.');
    if (photo) {
      try {
        const withPhoto = await api.uploadPhoto(id, photo);
        dispatch(syncTask(withPhoto));
      } catch (e) {
        problems.push(`Foto gagal diunggah: ${errorMessage(e)}`);
      }
    }

    schedule(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
      if (problems.length) showAlert('Perubahan tersimpan dengan catatan', problems.join('\n'));
    }, 360);
  };

  return <TaskForm task={task} submitLabel="Simpan Perubahan" onSubmit={submit} />;
}

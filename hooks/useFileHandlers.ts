import React, { useState, useCallback } from 'react';
import { logger } from '../utils/observability';

interface FileHandlersProps {
    onUpload: (file: File) => void;
    onError: (msg: string) => void;
}

/**
 * Hook to manage file drop zones and file selection.
 */
export const useFileHandlers = ({ onUpload, onError }: FileHandlersProps) => {
    const [isDragging, setIsDragging] = useState(false);

    const onDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    }, []);

    const onDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    }, []);

    const validateAndUpload = useCallback((file: File) => {
        const isAudio = file.type.startsWith('audio/') ||
            file.name.endsWith('.mp3') ||
            file.name.endsWith('.wav') ||
            file.name.endsWith('.m4a');

        if (isAudio) {
            logger.trackEvent('file_selected', { fileName: file.name, fileSize: file.size });
            onUpload(file);
        } else {
            logger.trackError('invalid_file_type', { fileName: file.name, type: file.type });
            onError("Please select a valid audio file (MP3, WAV, or M4A).");
        }
    }, [onUpload, onError]);

    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            validateAndUpload(files[0]);
        }
    }, [validateAndUpload]);

    const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files.length > 0) {
            validateAndUpload(files[0]);
        }
    }, [validateAndUpload]);

    return {
        isDragging,
        onDragOver,
        onDragLeave,
        onDrop,
        onFileChange
    };
};

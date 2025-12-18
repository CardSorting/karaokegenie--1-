import { Request, Response } from 'express';
import { userService, RESERVED_USERNAMES } from '../services/UserService';
import { Logger } from '../utils/observability';

export async function updateProfile(req: Request, res: Response) {
    try {
        const authenticatedUser = req.user;
        if (!authenticatedUser) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const userId = authenticatedUser.uid;
        const data = req.body;
        if (!data) {
            return res.status(400).json({ error: 'Missing profile data' });
        }
        // Validate username if being updated
        if (data.username) {
            const cleanUsername = data.username.trim().toLowerCase();
            if (RESERVED_USERNAMES.includes(cleanUsername)) {
                return res.status(400).json({ error: 'This username is reserved and cannot be used.' });
            }
            const available = await userService.isUsernameAvailable(cleanUsername, userId);
            if (!available) {
                return res.status(400).json({ error: 'This username is already taken.' });
            }
            // Pass clean username back to service via data object
            data.username = cleanUsername;
        }
        await userService.updateProfile(userId, data);
        return res.status(200).json({ success: true });
    } catch (error: any) {
        Logger.error('Error updating profile', error);
        return res.status(500).json({ error: error.message || 'Failed to update profile' });
    }
}

export async function checkUsername(req: Request, res: Response) {
    try {
        const { username } = req.body;
        const authenticatedUser = req.user;
        const currentUserId = authenticatedUser?.uid;
        if (!username) {
            return res.status(400).json({ error: 'Missing username' });
        }
        const available = await userService.isUsernameAvailable(username, currentUserId);
        return res.status(200).json({ available });
    } catch (error: any) {
        Logger.error('Error checking username', error);
        return res.status(500).json({ error: error.message || 'Failed to check username' });
    }
}


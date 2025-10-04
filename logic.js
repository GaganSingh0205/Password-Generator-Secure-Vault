 // Application State
        let currentUser = null;
        let vaultItems = [];
        let currentEditId = null;
        let copyTimeout = null;



        // Encryption key derived from user password
        let encryptionKey = null;

        // Initialize app
        document.addEventListener('DOMContentLoaded', function() {
            initializeApp();
        });

        function initializeApp() {
            // Check if user is logged in
            const savedUser = localStorage.getItem('currentUser');
            if (savedUser) {
                currentUser = JSON.parse(savedUser);
                showApp();
            } else {
                showAuth();
            }

            setupEventListeners();
        }

        function setupEventListeners() {
            // Auth form listeners
            document.getElementById('loginFormElement').addEventListener('submit', handleLogin);
            document.getElementById('signupFormElement').addEventListener('submit', handleSignup);
            document.getElementById('showSignup').addEventListener('click', showSignupForm);
            document.getElementById('showLogin').addEventListener('click', showLoginForm);
            document.getElementById('logoutBtn').addEventListener('click', handleLogout);

            // Password generator listeners
            document.getElementById('lengthSlider').addEventListener('input', updateLengthDisplay);
            document.getElementById('generateBtn').addEventListener('click', generatePassword);
            document.getElementById('copyPasswordBtn').addEventListener('click', copyPassword);
            document.getElementById('savePasswordBtn').addEventListener('click', saveGeneratedPassword);

            // Vault listeners
            document.getElementById('quickAddForm').addEventListener('submit', handleQuickAdd);
            document.getElementById('searchBox').addEventListener('input', handleSearch);

            // Modal listeners
            document.getElementById('closeEditModal').addEventListener('click', closeEditModal);
            document.getElementById('cancelEdit').addEventListener('click', closeEditModal);
            document.getElementById('editForm').addEventListener('submit', handleEditSave);

            // Click outside modal to close
            document.getElementById('editModal').addEventListener('click', function(e) {
                if (e.target === this) closeEditModal();
            });
        }

        // Authentication Functions
        function handleLogin(e) {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;

            // Get users from localStorage
            const users = JSON.parse(localStorage.getItem('users') || '{}');
            
            if (users[email] && users[email].password === hashPassword(password)) {
                currentUser = { email };
                localStorage.setItem('currentUser', JSON.stringify(currentUser));
                
                // Derive encryption key from password
                encryptionKey = CryptoJS.PBKDF2(password, email, { keySize: 256/32 }).toString();
                
                loadVaultItems();
                showApp();
                showToast('Welcome back!');
            } else {
                showToast('Invalid email or password', 'error');
            }
        }

        function handleSignup(e) {
            e.preventDefault();
            const email = document.getElementById('signupEmail').value;
            const password = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            if (password !== confirmPassword) {
                showToast('Passwords do not match', 'error');
                return;
            }

            if (password.length < 8) {
                showToast('Password must be at least 8 characters', 'error');
                return;
            }

            // Get existing users
            const users = JSON.parse(localStorage.getItem('users') || '{}');
            
            if (users[email]) {
                showToast('Email already exists', 'error');
                return;
            }

            // Save new user
            users[email] = {
                password: hashPassword(password),
                createdAt: new Date().toISOString()
            };
            localStorage.setItem('users', JSON.stringify(users));

            currentUser = { email };
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            // Derive encryption key from password
            encryptionKey = CryptoJS.PBKDF2(password, email, { keySize: 256/32 }).toString();
            
            vaultItems = [];
            showApp();
            showToast('Account created successfully!');
        }

        function handleLogout() {
            currentUser = null;
            encryptionKey = null;
            vaultItems = [];
            localStorage.removeItem('currentUser');
            showAuth();
            showToast('Logged out successfully');
        }

        function hashPassword(password) {
            return CryptoJS.SHA256(password).toString();
        }

        // UI Navigation Functions
        function showAuth() {
            document.getElementById('authScreen').classList.remove('hidden');
            document.getElementById('appScreen').classList.add('hidden');
        }

        function showApp() {
            document.getElementById('authScreen').classList.add('hidden');
            document.getElementById('appScreen').classList.remove('hidden');
            document.getElementById('userEmail').textContent = currentUser.email;
            renderVaultItems();
        }

        function showSignupForm() {
            document.getElementById('loginForm').classList.add('hidden');
            document.getElementById('signupForm').classList.remove('hidden');
        }

        function showLoginForm() {
            document.getElementById('signupForm').classList.add('hidden');
            document.getElementById('loginForm').classList.remove('hidden');
        }

        // Password Generator Functions
        function updateLengthDisplay() {
            const length = document.getElementById('lengthSlider').value;
            document.getElementById('lengthValue').textContent = length;
        }

        function generatePassword() {
            const length = parseInt(document.getElementById('lengthSlider').value);
            const includeUppercase = document.getElementById('includeUppercase').checked;
            const includeLowercase = document.getElementById('includeLowercase').checked;
            const includeNumbers = document.getElementById('includeNumbers').checked;
            const includeSymbols = document.getElementById('includeSymbols').checked;
            const excludeSimilar = document.getElementById('excludeSimilar').checked;

            let charset = '';
            
            if (includeUppercase) charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            if (includeLowercase) charset += 'abcdefghijklmnopqrstuvwxyz';
            if (includeNumbers) charset += '0123456789';
            if (includeSymbols) charset += '!@#$%^&*()_+-=[]{}|;:,.<>?';

            if (excludeSimilar) {
                charset = charset.replace(/[0O1lI]/g, '');
            }

            if (!charset) {
                showToast('Please select at least one character type', 'error');
                return;
            }

            let password = '';
            for (let i = 0; i < length; i++) {
                password += charset.charAt(Math.floor(Math.random() * charset.length));
            }

            document.getElementById('passwordDisplay').textContent = password;
            document.getElementById('copyPasswordBtn').classList.remove('hidden');
            document.getElementById('savePasswordBtn').classList.remove('hidden');
        }

        function copyPassword() {
            const password = document.getElementById('passwordDisplay').textContent;
            navigator.clipboard.writeText(password).then(() => {
                showToast('Password copied to clipboard!');
                
                // Clear clipboard after 15 seconds
                if (copyTimeout) clearTimeout(copyTimeout);
                copyTimeout = setTimeout(() => {
                    navigator.clipboard.writeText('');
                }, 15000);
            });
        }

        function saveGeneratedPassword() {
            const password = document.getElementById('passwordDisplay').textContent;
            document.getElementById('quickPassword').value = password;
            document.getElementById('quickTitle').focus();
            showToast('Password added to quick form');
        }

        // Vault Functions
        function handleQuickAdd(e) {
            e.preventDefault();
            
            const title = document.getElementById('quickTitle').value;
            const username = document.getElementById('quickUsername').value;
            const password = document.getElementById('quickPassword').value;
            const url = document.getElementById('quickUrl').value;

            const vaultItem = {
                id: Date.now().toString(),
                title,
                username,
                password,
                url,
                notes: '',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            vaultItems.push(vaultItem);
            saveVaultItems();
            renderVaultItems();
            
            // Clear form
            document.getElementById('quickAddForm').reset();
            
            showToast('Item added to vault successfully!');
        }

        function loadVaultItems() {
            const encryptedData = localStorage.getItem(`vault_${currentUser.email}`);
            if (encryptedData) {
                try {
                    const decryptedData = CryptoJS.AES.decrypt(encryptedData, encryptionKey).toString(CryptoJS.enc.Utf8);
                    vaultItems = JSON.parse(decryptedData);
                } catch (error) {
                    console.error('Failed to decrypt vault data');
                    vaultItems = [];
                }
            } else {
                vaultItems = [];
            }
        }

        function saveVaultItems() {
            const encryptedData = CryptoJS.AES.encrypt(JSON.stringify(vaultItems), encryptionKey).toString();
            localStorage.setItem(`vault_${currentUser.email}`, encryptedData);
        }

        function renderVaultItems() {
            const container = document.getElementById('vaultItems');
            const searchTerm = document.getElementById('searchBox').value.toLowerCase();
            
            let filteredItems = vaultItems;
            if (searchTerm) {
                filteredItems = vaultItems.filter(item => 
                    item.title.toLowerCase().includes(searchTerm) ||
                    item.username.toLowerCase().includes(searchTerm) ||
                    item.url.toLowerCase().includes(searchTerm)
                );
            }

            if (filteredItems.length === 0) {
                container.innerHTML = searchTerm ? 
                    '<p style="text-align: center; color: #666; padding: 40px;">No items match your search.</p>' :
                    '<p style="text-align: center; color: #666; padding: 40px;">Your vault is empty. Add some passwords to get started!</p>';
                return;
            }

            container.innerHTML = filteredItems.map(item => `
                <div class="vault-item">
                    <div class="vault-item-header">
                        <div class="vault-item-title">${escapeHtml(item.title)}</div>
                        <div class="vault-item-actions">
                            <button class="btn btn-secondary" onclick="copyItemPassword('${item.id}')">Copy</button>
                            <button class="btn btn-secondary" onclick="editItem('${item.id}')">Edit</button>
                            <button class="btn btn-danger" onclick="deleteItem('${item.id}')">Delete</button>
                        </div>
                    </div>
                    <div class="vault-item-details">
                        <div class="vault-item-field">
                            <span class="vault-item-label">Username:</span>
                            <span class="vault-item-value">${escapeHtml(item.username || 'Not set')}</span>
                        </div>
                        <div class="vault-item-field">
                            <span class="vault-item-label">Password:</span>
                            <span class="vault-item-value password-field" id="password-${item.id}">••••••••••••</span>
                            <button class="btn btn-secondary" onclick="togglePasswordVisibility('${item.id}')">👁️</button>
                        </div>
                        ${item.url ? `
                        <div class="vault-item-field">
                            <span class="vault-item-label">URL:</span>
                            <span class="vault-item-value">
                                <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.url)}</a>
                            </span>
                        </div>
                        ` : ''}
                        ${item.notes ? `
                        <div class="vault-item-field" style="grid-column: 1 / -1;">
                            <span class="vault-item-label">Notes:</span>
                            <span class="vault-item-value">${escapeHtml(item.notes)}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>
            `).join('');
        }

        function handleSearch() {
            renderVaultItems();
        }

        function copyItemPassword(itemId) {
            const item = vaultItems.find(i => i.id === itemId);
            if (item) {
                navigator.clipboard.writeText(item.password).then(() => {
                    showToast('Password copied to clipboard!');
                    
                    // Clear clipboard after 15 seconds
                    if (copyTimeout) clearTimeout(copyTimeout);
                    copyTimeout = setTimeout(() => {
                        navigator.clipboard.writeText('');
                    }, 15000);
                });
            }
        }

        function togglePasswordVisibility(itemId) {
            const passwordElement = document.getElementById(`password-${itemId}`);
            const item = vaultItems.find(i => i.id === itemId);
            
            if (passwordElement.classList.contains('revealed')) {
                passwordElement.textContent = '••••••••••••';
                passwordElement.classList.remove('revealed');
            } else {
                passwordElement.textContent = item.password;
                passwordElement.classList.add('revealed');
            }
        }

        function editItem(itemId) {
            const item = vaultItems.find(i => i.id === itemId);
            if (!item) return;

            currentEditId = itemId;
            
            document.getElementById('editTitle').value = item.title;
            document.getElementById('editUsername').value = item.username || '';
            document.getElementById('editPassword').value = item.password;
            document.getElementById('editUrl').value = item.url || '';
            document.getElementById('editNotes').value = item.notes || '';
            
            document.getElementById('editModal').classList.add('active');
        }

        function handleEditSave(e) {
            e.preventDefault();
            
            const itemIndex = vaultItems.findIndex(i => i.id === currentEditId);
            if (itemIndex === -1) return;

            vaultItems[itemIndex] = {
                ...vaultItems[itemIndex],
                title: document.getElementById('editTitle').value,
                username: document.getElementById('editUsername').value,
                password: document.getElementById('editPassword').value,
                url: document.getElementById('editUrl').value,
                notes: document.getElementById('editNotes').value,
                updatedAt: new Date().toISOString()
            };

            saveVaultItems();
            renderVaultItems();
            closeEditModal();
            showToast('Item updated successfully!');
        }

        function closeEditModal() {
            document.getElementById('editModal').classList.remove('active');
            currentEditId = null;
        }

        function deleteItem(itemId) {
            if (confirm('Are you sure you want to delete this item? This action cannot be undone.')) {
                vaultItems = vaultItems.filter(i => i.id !== itemId);
                saveVaultItems();
                renderVaultItems();
                showToast('Item deleted successfully');
            }
        }

        // Utility Functions
        function showToast(message, type = 'success') {
            const toast = document.getElementById('toast');
            toast.textContent = message;
            toast.style.background = type === 'error' ? '#dc3545' : '#28a745';
            toast.classList.add('show');
            
            setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }

        function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }
<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Pengguna;
use App\Models\User;
use Database\Seeders\CreatorSeeder;
use Database\Seeders\FlipPlaySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FlipPlayModul5Test extends TestCase
{
    use RefreshDatabase;

    private const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aW1sAAAAASUVORK5CYII=';

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed([
            FlipPlaySeeder::class,
            CreatorSeeder::class,
        ]);
    }

    private function registerAndLoginUser(string $email = 'user@flipplay.test', string $password = 'secret123'): string
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Regular User',
            'email' => $email,
            'password' => $password,
            'role' => 'creator', // must be ignored
        ])->assertStatus(201);

        $login = $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => $password,
        ])->assertStatus(200);

        return $login->json('token');
    }

    private function loginCreator(): string
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'password123',
        ])->assertStatus(200);

        return $login->json('token');
    }

    public function test_register_assigns_default_user_role_and_ignores_role_input(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Andi',
            'email' => 'andi@example.com',
            'password' => 'password123',
            'role' => 'creator',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('message', 'User registered successfully')
            ->assertJsonPath('user.email', 'andi@example.com')
            ->assertJsonPath('user.role', 'user');

        $this->assertDatabaseHas('users', [
            'email' => 'andi@example.com',
            'role' => 'user',
        ]);
    }

    public function test_register_validation_fails_with_422(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => '',
            'email' => 'not-an-email',
            'password' => '123',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_login_returns_token_and_invalid_credentials_return_401(): void
    {
        $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'wrong-password',
        ])->assertStatus(401)
            ->assertJsonPath('message', 'Invalid email or password');

        $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'password123',
        ])->assertStatus(200)
            ->assertJsonStructure(['message', 'user', 'token'])
            ->assertJsonPath('user.role', 'creator');
    }

    public function test_me_and_logout_invalidate_jwt_token(): void
    {
        $token = $this->registerAndLoginUser();

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'user@flipplay.test');

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully logged out');

        // Reset cached auth guard user in the same test process
        auth('api')->forgetUser();

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_public_and_protected_routes_enforce_authentication(): void
    {
        $media = Media::firstOrFail();
        $pengguna = Pengguna::firstOrFail();

        // Public catalog accessible without token
        $this->getJson('/api/media')->assertStatus(200);
        $this->getJson("/api/media/{$media->id}")->assertStatus(200);

        // Protected routes reject unauthenticated requests with 401
        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->postJson('/api/auth/logout')->assertStatus(401);
        $this->getJson('/api/pengguna')->assertStatus(401);
        $this->postJson('/api/pengguna', [])->assertStatus(401);
        $this->getJson("/api/pengguna/{$pengguna->id}/koleksi")->assertStatus(401);
        $this->postJson("/api/pengguna/{$pengguna->id}/koleksi", [])->assertStatus(401);
        $this->deleteJson("/api/pengguna/{$pengguna->id}/koleksi/{$media->id}")->assertStatus(401);

        // Creator Studio & write media routes also reject unauthenticated requests
        $this->getJson('/api/creator-studio/media')->assertStatus(401);
        $this->postJson('/api/creator-studio/media', [])->assertStatus(401);
        $this->postJson('/api/media', [])->assertStatus(401);

        // Even without Accept: application/json header, API must return 401 JSON (not 500 Route [login] not defined)
        $this->get('/api/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');
        $this->get('/api/creator-studio/media')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated.');
    }

    public function test_authenticated_user_can_access_pengguna_and_koleksi_but_is_forbidden_from_creator_studio(): void
    {
        $userToken = $this->registerAndLoginUser();
        $pengguna = Pengguna::where('email', 'sari@example.com')->firstOrFail();
        $media = Media::firstOrFail();

        $this->withToken($userToken)->getJson('/api/pengguna')->assertStatus(200);
        $this->withToken($userToken)
            ->postJson("/api/pengguna/{$pengguna->id}/koleksi", ['media_id' => $media->id])
            ->assertStatus(201);
        $this->withToken($userToken)
            ->deleteJson("/api/pengguna/{$pengguna->id}/koleksi/{$media->id}")
            ->assertStatus(200);

        // Role 'user' must be rejected (403 Forbidden) on ALL Creator Studio & media write endpoints
        $this->withToken($userToken)->getJson('/api/creator-studio/media')->assertStatus(403);
        $this->withToken($userToken)->getJson("/api/creator-studio/media/{$media->id}")->assertStatus(403);
        $this->withToken($userToken)->postJson('/api/creator-studio/media', [
            'judul' => 'Blocked Content',
            'jenis' => 'film',
            'genre' => 'Action',
        ])->assertStatus(403);
        $this->withToken($userToken)->patchJson("/api/creator-studio/media/{$media->id}", [
            'judul' => 'Hacked',
        ])->assertStatus(403);
        $this->withToken($userToken)->deleteJson("/api/creator-studio/media/{$media->id}")->assertStatus(403);

        $this->withToken($userToken)->postJson('/api/media', [
            'judul' => 'Blocked Direct Media',
            'jenis' => 'film',
            'genre' => 'Action',
        ])->assertStatus(403);
        $this->withToken($userToken)->patchJson("/api/media/{$media->id}", ['judul' => 'Hacked'])->assertStatus(403);
        $this->withToken($userToken)->deleteJson("/api/media/{$media->id}")->assertStatus(403);
    }

    public function test_creator_can_perform_crud_and_upload_thumbnail_in_creator_studio(): void
    {
        Storage::fake('public');

        $creatorToken = $this->loginCreator();
        $pngContent = base64_decode(self::TINY_PNG_BASE64);

        $file = UploadedFile::fake()->createWithContent('poster.png', $pngContent);

        // CREATE with file upload
        $createRes = $this->withToken($creatorToken)->post('/api/creator-studio/media', [
            'judul' => 'Dune Part Two',
            'jenis' => 'film',
            'genre' => 'Sci-Fi',
            'tahun_rilis' => 2024,
            'durasi_menit' => 166,
            'deskripsi' => 'Epik fiksi ilmiah',
            'thumbnail' => $file,
        ], ['Accept' => 'application/json']);

        $createRes->assertStatus(201)
            ->assertJsonPath('message', 'Media berhasil ditambahkan.')
            ->assertJsonPath('data.judul', 'Dune Part Two');

        $mediaId = $createRes->json('data.id');
        $storedPath = $createRes->json('data.thumbnail');
        $thumbnailUrl = $createRes->json('data.thumbnail_url');

        $this->assertNotNull($storedPath);
        $this->assertStringContainsString('/storage/' . $storedPath, $thumbnailUrl);
        Storage::disk('public')->assertExists($storedPath);

        // READ list & detail via Creator Studio
        $this->withToken($creatorToken)
            ->getJson('/api/creator-studio/media')
            ->assertStatus(200);

        $this->withToken($creatorToken)
            ->getJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('data.thumbnail', $storedPath);

        // UPDATE without new thumbnail preserves old thumbnail
        $this->withToken($creatorToken)
            ->patchJson("/api/creator-studio/media/{$mediaId}", [
                'judul' => 'Dune: Part Two',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.judul', 'Dune: Part Two')
            ->assertJsonPath('data.thumbnail', $storedPath);

        // UPDATE with new thumbnail replaces old file on public disk
        $newFile = UploadedFile::fake()->createWithContent('poster-v2.png', $pngContent);
        $updateRes = $this->withToken($creatorToken)->post("/api/creator-studio/media/{$mediaId}", [
            '_method' => 'PATCH',
            'thumbnail' => $newFile,
        ], ['Accept' => 'application/json']);

        $updateRes->assertStatus(200);
        $newPath = $updateRes->json('data.thumbnail');
        $this->assertNotSame($storedPath, $newPath);
        Storage::disk('public')->assertMissing($storedPath);
        Storage::disk('public')->assertExists($newPath);

        // DELETE removes database record and stored thumbnail
        $this->withToken($creatorToken)
            ->deleteJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus.');

        Storage::disk('public')->assertMissing($newPath);
        $this->assertDatabaseMissing('media', ['id' => $mediaId]);
    }

    public function test_thumbnail_upload_validates_file_type_and_size(): void
    {
        Storage::fake('public');
        $creatorToken = $this->loginCreator();

        $invalidFile = UploadedFile::fake()->create('script.php', 10, 'application/x-php');

        $this->withToken($creatorToken)->post('/api/creator-studio/media', [
            'judul' => 'Invalid Upload',
            'jenis' => 'film',
            'genre' => 'Drama',
            'thumbnail' => $invalidFile,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);

        $oversizedPng = UploadedFile::fake()->create('huge.png', 11000, 'image/png');

        $this->withToken($creatorToken)->post('/api/creator-studio/media', [
            'judul' => 'Oversized Upload',
            'jenis' => 'film',
            'genre' => 'Drama',
            'thumbnail' => $oversizedPng,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);
    }
}

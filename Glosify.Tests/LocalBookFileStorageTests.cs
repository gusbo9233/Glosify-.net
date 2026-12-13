using Glosify.Services.Storage;
using Xunit;

namespace Glosify.Tests;

public sealed class LocalBookFileStorageTests
{
    [Fact]
    public async Task BrowserTestsKeepUploadsAcrossRequestsOutsideThePublishDirectoryAndRemoveThemAtShutdown()
    {
        const string key = "../a/b.pdf";
        var root = Directory.CreateTempSubdirectory();
        try
        {
            var host = new StubHostEnvironment("BrowserTesting") { ContentRootPath = root.FullName };
            string files;
            using (var directory = new LocalBookDirectory(host))
            {
                files = directory.Location;
                var first = new LocalBookFileStorage(directory, new AlwaysAvailablePaidServiceGate());
                using var upload = new MemoryStream("test PDF"u8.ToArray());
                Assert.Equal(key, await first.UploadAsync(upload, key, "application/pdf"));
                Assert.Single(Directory.GetFiles(files, "*.pdf"));
                Assert.Empty(root.GetFileSystemInfos());

                var second = new LocalBookFileStorage(directory, new AlwaysAvailablePaidServiceGate());
                await using var saved = await second.OpenReadAsync(key);
                Assert.Equal(upload.Length, saved.Length);
                using var anotherRun = new LocalBookDirectory(host);
                Assert.NotEqual(files, anotherRun.Location);
                await Assert.ThrowsAsync<FileNotFoundException>(() =>
                    new LocalBookFileStorage(anotherRun, new AlwaysAvailablePaidServiceGate()).OpenReadAsync(key));
            }
            Assert.False(Directory.Exists(files));
        }
        finally
        {
            root.Delete(recursive: true);
        }
    }

    [Fact]
    public async Task DevelopmentKeepsFilesBetweenRunsAndAllowsDeletingAnAbsentFile()
    {
        var root = Directory.CreateTempSubdirectory();
        try
        {
            var host = new StubHostEnvironment("Development") { ContentRootPath = root.FullName };
            using (var directory = new LocalBookDirectory(host))
            {
                var store = new LocalBookFileStorage(directory, new AlwaysAvailablePaidServiceGate());
                await store.DeleteIfExistsAsync("missing");
                using var upload = new MemoryStream([1, 2, 3]);
                await store.UploadAsync(upload, "stored", "application/pdf");
            }
            using var next = new LocalBookDirectory(host);
            var reloaded = new LocalBookFileStorage(next, new AlwaysAvailablePaidServiceGate());
            Assert.Equal(Path.Combine(root.FullName, ".local-books"), next.Location);
            await using (var saved = await reloaded.OpenReadAsync("stored")) Assert.Equal(3, saved.Length);
            await reloaded.DeleteIfExistsAsync("stored");
            await reloaded.DeleteIfExistsAsync("stored");
            await Assert.ThrowsAsync<FileNotFoundException>(() => reloaded.OpenReadAsync("stored"));
        }
        finally
        {
            root.Delete(recursive: true);
        }
    }
}

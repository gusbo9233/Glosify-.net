using System.Security.Cryptography;
using System.Text;
using Glosify.Services.Ai;

namespace Glosify.Services.Storage;

// All requests from a browser test run share one directory. Keep it outside
// the publish tree so a build can be verified and reused across multiple runs.
internal sealed class LocalBookDirectory(IHostEnvironment host) : IDisposable
{
    private readonly DirectoryInfo? _temporary = host.IsEnvironment("BrowserTesting")
        ? Directory.CreateTempSubdirectory("glosify-browser-books-")
        : null;

    public string Location => _temporary?.FullName ?? Path.Combine(host.ContentRootPath, ".local-books");

    public void Dispose()
    {
        if (_temporary is { Exists: true }) _temporary.Delete(recursive: true);
    }
}

/// <summary>Development storage outside the static web root. The database retains the usual blob names.</summary>
internal sealed class LocalBookFileStorage(LocalBookDirectory directory, IPaidServiceGate paid) : IBookFileStorage
{
    private readonly string _directory = directory.Location;

    private string FileName(string blobName)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(blobName);
        // Opaque storage keys must never be treated as filesystem paths.
        return Path.Combine(_directory, Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(blobName))) + ".pdf");
    }

    public async Task<string> UploadAsync(Stream content, string blobName, string contentType, CancellationToken cancellationToken = default)
    {
        await paid.EnsureAvailableAsync(cancellationToken);
        Directory.CreateDirectory(_directory);
        var path = FileName(blobName);
        var temporary = path + "." + Guid.NewGuid().ToString("N");
        try
        {
            await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true))
                await content.CopyToAsync(output, cancellationToken);
            File.Move(temporary, path);
            return blobName;
        }
        finally
        {
            File.Delete(temporary);
        }
    }

    public Task<Stream> OpenReadAsync(string blobName, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var path = FileName(blobName);
        if (!File.Exists(path)) throw new FileNotFoundException("The PDF is not available in local storage.");
        return Task.FromResult<Stream>(File.OpenRead(path));
    }

    public Task DeleteIfExistsAsync(string blobName, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (Directory.Exists(_directory)) File.Delete(FileName(blobName));
        return Task.CompletedTask;
    }
}
